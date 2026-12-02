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

export interface OpenEmrFacilityDto {
  id?: string;
  uuid?: string;
  name?: string;
  phone?: string;
  street?: string;
  city?: string;
  facility_npi?: string;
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

const PROXY_PREFIX = '/openemr-proxy';

async function parseJsonSafe(res: Response) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { raw: text };
  }
}

export async function registerOpenEmrClient(site = 'default'): Promise<{
  client_id: string;
  client_secret: string;
}> {
  const res = await fetch(`${PROXY_PREFIX}/oauth2/${site}/registration`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      application_type: 'private',
      redirect_uris: ['http://localhost:5173/callback'],
      client_name: 'E-OPD MemoTrack Frontend',
      token_endpoint_auth_method: 'client_secret_post',
      contacts: ['admin@localhost'],
      scope:
        'openid offline_access api:oemr user/patient.read user/patient.write user/encounter.read user/encounter.write user/vital.read user/vital.write user/facility.read user/facility.write user/drug.read user/practitioner.read user/prescription.read',
    }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok || !data.client_id) {
    throw new Error(data.error_description || data.error || data.raw || `Registration failed (${res.status})`);
  }
  return {
    client_id: data.client_id,
    client_secret: data.client_secret || '',
  };
}

export async function requestPasswordToken(params: {
  site: string;
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
}): Promise<{ access_token: string; refresh_token?: string; expires_in?: number }> {
  const body = new URLSearchParams();
  body.set('grant_type', 'password');
  body.set('client_id', params.clientId);
  if (params.clientSecret) body.set('client_secret', params.clientSecret);
  body.set('username', params.username);
  body.set('password', params.password);
  body.set('user_role', 'users');
  body.set(
    'scope',
    'openid api:oemr user/patient.read user/patient.write user/encounter.read user/encounter.write user/vital.read user/vital.write user/facility.read user/facility.write user/drug.read user/practitioner.read user/prescription.read'
  );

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

async function apiRequest<T>(
  path: string,
  accessToken: string,
  site = 'default',
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${PROXY_PREFIX}/apis/${site}/api${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data.error_description || data.message || data.error || `OpenEMR API ${path} failed (${res.status})`);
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
};
