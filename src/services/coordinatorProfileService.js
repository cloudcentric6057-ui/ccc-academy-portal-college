import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const coordinatorProfileService = {
  getProfile: () => unwrap(api.get('/coordinator/profile')),

  changePassword: (payload) =>
    unwrap(api.put('/coordinator/profile/password', payload)),
};
