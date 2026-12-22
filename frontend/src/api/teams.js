import client from './client';

export const getTeams = () => client.get('/api/teams').then(r => r.data);
export const createTeam = (data) => client.post('/api/teams', data).then(r => r.data);
export const getTeam = (slug) => client.get(`/api/teams/${slug}`).then(r => r.data);
export const checkInvite = (slug, token) => client.post(`/api/teams/${slug}/invite/check`, { token }).then(r => r.data);
export const joinTeam = (slug, token) => client.post(`/api/teams/${slug}/join`, { token }).then(r => r.data);
export const leaveTeam = (slug) => client.delete(`/api/teams/${slug}/leave`).then(r => r.data);
export const deleteTeam = (slug) => client.delete(`/api/teams/${slug}`).then(r => r.data);
export const getLeaderboard = (slug) => client.get(`/api/teams/${slug}/leaderboard`).then(r => r.data);
export const getTeamInsights = (slug) => client.get(`/api/teams/${slug}/insights`).then(r => r.data);
export const generateInvite = (slug) => client.post(`/api/teams/${slug}/invite`).then(r => r.data);
