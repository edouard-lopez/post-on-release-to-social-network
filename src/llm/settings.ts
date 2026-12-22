export interface LlmSettings {
  apiKey: string;
  model: string;
  baseUrl: string;
}

export const requireSetting = (value: string, input: string, provider: string): void => {
  if (!value) throw new Error(`Input "${input}" is required with summary-provider: ${provider}`);
};
