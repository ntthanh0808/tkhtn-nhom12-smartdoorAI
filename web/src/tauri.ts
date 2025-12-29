import { invoke } from '@tauri-apps/api/core';

export interface TauriAPI {
  startBackend: () => Promise<string>;
  stopBackend: () => Promise<string>;
  getBackendUrl: () => Promise<string>;
}

export const tauri: TauriAPI = {
  startBackend: () => invoke('start_backend'),
  stopBackend: () => invoke('stop_backend'),
  getBackendUrl: () => invoke('get_backend_url'),
};

// Kiểm tra xem có đang chạy trong Tauri không
export const isTauri = () => {
  return '__TAURI__' in window;
};

// Lấy backend URL (localhost cho web, hoặc từ Tauri command)
export const getApiUrl = async (): Promise<string> => {
  if (isTauri()) {
    return await tauri.getBackendUrl();
  }
  return 'http://localhost:8000';
};
