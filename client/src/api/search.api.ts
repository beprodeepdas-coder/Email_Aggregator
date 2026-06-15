import { api } from 'api';
import { Message } from '../store/mailSlice';

export interface SearchResult {
  query: string;
  count: number;
  messages: Message[];
}

export const searchApi = {
  search: async (q: string, profileId: string): Promise<SearchResult> => {
    const res = await api.get('/search', { params: { q, profileId } });
    return res.data;
  },
};