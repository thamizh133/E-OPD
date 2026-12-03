export interface OpenEmrConnectionState {
  connected: boolean;
  baseUrl: string;
  site: string;
  clientId: string;
  clientSecret: string;
  username: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  lastSyncAt: string;
  lastError: string;
  supportedScopes?: string[];
}

export interface OpenEmrPatientDto {
  id?: string;
  uuid?: string;
  pid?: string | number;
  pubpid?: string;
  fname?: string;
  lname?: string;
  DOB?: string;
  sex?: string;
  street?: string;
  city?: string;
  phone_home?: string;
  phone_cell?: string;
}

export interface OpenEmrEncounterDto {
  id?: string | number;
  uuid?: string;
  eid?: string | number;
  date?: string;
  reason?: string;
}

export interface OpenEmrVitalDto {
  id?: string | number;
  uuid?: string;
  bps?: string | number;
  bpd?: string | number;
  temperature?: string | number;
  pulse?: string | number;
  oxygen_saturation?: string | number;
  weight?: string | number;
  height?: string | number;
  date?: string;
}

export interface OpenEmrFacilityDto {
  id?: string;
  uuid?: string;
  name?: string;
  phone?: string;
  street?: string;
  city?: string;
  facility_npi?: string;
  federal_ein?: string;
}

export interface OpenEmrDrugDto {
  drug_id?: string | number;
  uuid?: string;
  name?: string;
  ndc_number?: string;
  form?: string;
  size?: string;
  unit?: string;
}

export interface OpenEmrPractitionerDto {
  id?: string;
  uuid?: string;
  fname?: string;
  lname?: string;
  npi?: string;
  phonew1?: string;
  specialty?: string;
}

const PROXY_PREFIX = '/openemr-proxy';

const DESIRED_SCOPES = [
  'openid',
  'offline_access',
  'api:oemr',
  'api:fhir',
  'user/patient.read',
  'user/patient.write',
  'user/patient.crus',
  'user/encounter.read',
  'user/encounter.write',
  'user/encounter.crus',
  'user/vital.read',
  'user/vital.write',
  'user/vital.crus',
  'user/facility.read',
  'user/facility.write',
  'user/facility.crus',
  'user/drug.read',
  'user/drug.rs',
  'user/practitioner.read',
  'user/practitioner.rs',
  'user/medical_problem.read',
  'user/medical_problem.write',
  'user/medical_problem.cruds',
  'user/allergy.read',
  'user/allergy.write',
  'user/allergy.cruds',
  'user/prescription.read',
  'user/prescription.write',
  'user/prescription.rs',
  'user/prescription.cruds',
  'user/Practitioner.rs',
  'user/Practitioner.read',
];

const FALLBACK_SCOPE_STRING =
  'openid offline_access api:oemr user/patient.read user/patient.write user/encounter.read user/encounter.write user/vital.read user/vital.write user/facility.read user/facility.write';

async function parseJsonSafe(res: Response) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}

export async function discoverOpenEmrConfig(site = 'default'): Promise<{
  reachable: boolean;
  scopesSupported: string[];
  issuer?: string;
}> {
  const res = await fetch(`${PROXY_PREFIX}/oauth2/${site}/.well-known/openid-configuration`);
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data.error_description || data.error || `OpenEMR discovery failed (${res.status})`);
  }
  return {
    reachable: true,
    scopesSupported: Array.isArray(data.scopes_supported) ? data.scopes_supported : [],
    issuer: data.issuer,
  };
}

export function buildScopeString(scopesSupported: string[] = []): string {
  if (!scopesSupported || scopesSupported.length === 0) {
    return FALLBACK_SCOPE_STRING;
  }
  const supportedSet = new Set(scopesSupported);
  const matched = DESIRED_SCOPES.filter((s) => supportedSet.has(s));
  return matched.length > 0 ? matched.join(' ') : FALLBACK_SCOPE_STRING;
}

export async function registerOpenEmrClient(site = 'default'): Promise<{
  client_id: string;
  client_secret: string;
  scopesSupported: string[];
}> {
  let scopesSupported: string[] = [];
  try {
    const disc = await discoverOpenEmrConfig(site);
    scopesSupported = disc.scopesSupported;
  } catch {
    // Proceed with fallback scope list if discovery endpoint is restricted
  }

  const scope = buildScopeString(scopesSupported);
  const res = await fetch(`${PROXY_PREFIX}/oauth2/${site}/registration`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      application_type: 'private',
      grant_types: ['authorization_code', 'password', 'refresh_token'],
      redirect_uris: ['http://localhost:5173/callback'],
      client_name: 'E-OPD Clinical Workflow Frontend',
      token_endpoint_auth_method: 'client_secret_post',
      contacts: ['admin@localhost'],
      scope,
    }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.client_id) {
    throw new Error(data.error_description || data.error || data.raw || `Registration failed (${res.status})`);
  }
  return {
    client_id: data.client_id,
    client_secret: data.client_secret || '',
    scopesSupported,
  };
}

export async function requestPasswordToken(params: {
  site: string;
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
  scopesSupported?: string[];
}): Promise<{ access_token: string; refresh_token?: string; expires_in?: number }> {
  const scope = buildScopeString(params.scopesSupported);
  const body = new URLSearchParams();
  body.set('grant_type', 'password');
  body.set('client_id', params.clientId);
  if (params.clientSecret) body.set('client_secret', params.clientSecret);
  body.set('username', params.username);
  body.set('password', params.password);
  body.set('user_role', 'users');
  body.set('scope', scope);

  const res = await fetch(`${PROXY_PREFIX}/oauth2/${params.site}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || data.raw || `Token request failed (${res.status})`);
  }
  return data;
}

export async function refreshAccessToken(params: {
  site: string;
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}): Promise<{ access_token: string; refresh_token?: string; expires_in?: number }> {
  const body = new URLSearchParams();
  body.set('grant_type', 'refresh_token');
  body.set('client_id', params.clientId);
  if (params.clientSecret) body.set('client_secret', params.clientSecret);
  body.set('refresh_token', params.refreshToken);

  const res = await fetch(`${PROXY_PREFIX}/oauth2/${params.site}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || `Token refresh failed (${res.status})`);
  }
  return data;
}

async function apiRequest<T>(
  path: string,
  accessToken: string,
  site = 'default',
  options: RequestInit = {},
  basePrefix: 'api' | 'fhir' = 'api'
): Promise<T> {
  const res = await fetch(`${PROXY_PREFIX}/apis/${site}/${basePrefix}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: basePrefix === 'fhir' ? 'application/fhir+json' : 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data.error_description || data.message || data.error || `OpenEMR ${basePrefix} ${path} failed (${res.status})`);
  }
  return (data.data ?? data) as T;
}

export const openemrApi = {
  getPatients: (token: string, site = 'default') =>
    apiRequest<OpenEmrPatientDto[]>('/patient', token, site),

  createPatient: (
    token: string,
    payload: {
      fname: string;
      lname: string;
      DOB: string;
      sex: string;
      street?: string;
      phone_home?: string;
      pubpid?: string;
    },
    site = 'default'
  ) =>
    apiRequest<{ pid?: number; uuid?: string }>('/patient', token, site, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePatient: (
    token: string,
    puuid: string,
    payload: Partial<{
      fname: string;
      lname: string;
      DOB: string;
      sex: string;
      street: string;
      phone_home: string;
    }>,
    site = 'default'
  ) =>
    apiRequest<Record<string, unknown>>(`/patient/${puuid}`, token, site, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getEncounters: (token: string, puuid: string, site = 'default') =>
    apiRequest<OpenEmrEncounterDto[]>(`/patient/${puuid}/encounter`, token, site),

  createEncounter: (
    token: string,
    puuid: string,
    payload: {
      date: string;
      reason: string;
      facility_id?: string;
      pc_catid?: string;
    },
    site = 'default'
  ) =>
    apiRequest<{ encounter?: number; uuid?: string }>(`/patient/${puuid}/encounter`, token, site, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getVitals: (token: string, puuid: string, euuid: string, site = 'default') =>
    apiRequest<OpenEmrVitalDto[]>(`/patient/${puuid}/encounter/${euuid}/vital`, token, site),

  createVital: (
    token: string,
    puuid: string,
    euuid: string,
    payload: {
      bps: string;
      bpd: string;
      temperature: string;
      temp_method?: string;
      pulse: string;
      oxygen_saturation: string;
      weight: string;
      height: string;
    },
    site = 'default'
  ) =>
    apiRequest<Record<string, unknown>>(`/patient/${puuid}/encounter/${euuid}/vital`, token, site, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getFacilities: (token: string, site = 'default') =>
    apiRequest<OpenEmrFacilityDto[]>('/facility', token, site),

  createFacility: (
    token: string,
    payload: {
      name: string;
      phone?: string;
      street?: string;
      city?: string;
      tax_id_type?: string;
      federal_ein?: string;
    },
    site = 'default'
  ) =>
    apiRequest<{ id?: number; uuid?: string }>('/facility', token, site, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getDrugs: (token: string, site = 'default') =>
    apiRequest<OpenEmrDrugDto[]>('/drug', token, site),

  getMedicalProblems: (token: string, puuid: string, site = 'default') =>
    apiRequest<{ uuid?: string; title?: string; begdate?: string; diagnosis?: string }[]>(
      `/patient/${puuid}/medical_problem`,
      token,
      site
    ),

  createMedicalProblem: (
    token: string,
    puuid: string,
    payload: { title: string; begdate: string; diagnosis?: string },
    site = 'default'
  ) =>
    apiRequest<{ uuid?: string }>(`/patient/${puuid}/medical_problem`, token, site, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAllergies: (token: string, puuid: string, site = 'default') =>
    apiRequest<{ uuid?: string; title?: string; begdate?: string; comments?: string }[]>(
      `/patient/${puuid}/allergy`,
      token,
      site
    ),

  createAllergy: (
    token: string,
    puuid: string,
    payload: { title: string; begdate: string; comments?: string },
    site = 'default'
  ) =>
    apiRequest<{ uuid?: string }>(`/patient/${puuid}/allergy`, token, site, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPrescriptions: (token: string, puuid: string, site = 'default') =>
    apiRequest<
      {
        id?: number;
        uuid?: string;
        drug?: string;
        dosage?: string;
        quantity?: string;
        note?: string;
        diagnosis?: string;
        date_added?: string;
      }[]
    >(`/prescription?patient_uuid=${encodeURIComponent(puuid)}`, token, site),

  createPrescription: (
    token: string,
    payload: {
      patient_id: number;
      drug: string;
      dosage?: string;
      quantity?: string;
      provider_id?: number;
      note?: string;
      diagnosis?: string;
      start_date?: string;
      drug_dosage_instructions?: string;
    },
    site = 'default'
  ) =>
    apiRequest<{ id?: number; uuid?: string }>('/prescription', token, site, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deletePrescription: (token: string, rxUuid: string, puuid?: string, site = 'default') =>
    apiRequest<Record<string, unknown>>(
      `/prescription/${rxUuid}${puuid ? `?patient_uuid=${encodeURIComponent(puuid)}` : ''}`,
      token,
      site,
      { method: 'DELETE' }
    ),

  getPractitioners: async (token: string, site = 'default'): Promise<OpenEmrPractitionerDto[]> => {
    try {
      const res = await apiRequest<OpenEmrPractitionerDto[]>('/practitioner', token, site);
      if (Array.isArray(res)) return res;
    } catch {
      // Fallback to FHIR R4 Practitioner bundle
    }
    try {
      const bundle = await apiRequest<{ entry?: { resource?: { id?: string; name?: { given?: string[]; family?: string }[]; telecom?: { value?: string }[] } }[] }>(
        '/Practitioner',
        token,
        site,
        {},
        'fhir'
      );
      return (bundle.entry || []).map((e) => ({
        uuid: e.resource?.id,
        fname: e.resource?.name?.[0]?.given?.join(' ') || '',
        lname: e.resource?.name?.[0]?.family || '',
        phonew1: e.resource?.telecom?.[0]?.value || '',
      }));
    } catch {
      return [];
    }
  },
};
