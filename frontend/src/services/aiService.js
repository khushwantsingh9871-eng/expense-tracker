import api from './api';

export const sendAiMessage = async ({ message, history }) => {
  const { data } = await api.post('/ai/chat', { message, history });
  return data;
};

export const confirmAiExpense = async (expenseDraft) => {
  const { data } = await api.post('/ai/chat', {
    action: 'confirm_expense',
    expenseDraft,
  });
  return data;
};
