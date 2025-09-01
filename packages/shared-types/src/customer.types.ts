export interface Customer {
  id: string;
  phone_e164: string;
  phone_hash_sha256: string;
  name?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateCustomerRequest {
  phone_e164: string;
  name?: string;
}

export interface UpdateCustomerRequest {
  name?: string;
}
