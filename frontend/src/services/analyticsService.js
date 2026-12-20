import api from './api';

const cleanQuery = (params) =>
  Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );

export const getAnalyticsSummary = async (params = {}) => {
  const { data } = await api.get('/analytics/summary', { params: cleanQuery(params) });
  return data;
};

export const getAnalyticsTrends = async (params = {}) => {
  const { data } = await api.get('/analytics/trends', { params: cleanQuery(params) });
  return data;
};

export const getAnalyticsCategories = async (params = {}) => {
  const { data } = await api.get('/analytics/categories', { params: cleanQuery(params) });
  return data;
};
