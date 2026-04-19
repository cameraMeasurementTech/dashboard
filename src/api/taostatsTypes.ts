/** Subnet row from Taostats `GET /api/subnet/latest/v1` (see docs.taostats.io). */
export interface TaostatsSubnetRow {
  block_number?: number;
  timestamp?: string;
  netuid?: number;
  registration_cost?: string;
  neuron_registration_cost?: string;
  emission?: string;
  min_burn?: string;
  max_burn?: string;
  recycled_24_hours?: string;
  recycled_lifetime?: string;
  active_miners?: number;
  active_validators?: number;
  validators?: number;
  max_neurons?: number;
  tempo?: number;
  difficulty?: string;
  min_difficulty?: string;
  max_difficulty?: string;
  [key: string]: unknown;
}

export interface TaostatsSubnetLatestResponse {
  pagination?: {
    current_page?: number;
    per_page?: number;
    total_items?: number;
    total_pages?: number;
  };
  data?: TaostatsSubnetRow[];
}
