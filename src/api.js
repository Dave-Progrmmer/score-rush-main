// Client-side API wrapper consuming football-data.org and BallDontLie.
import { mockFootball, mockNba } from './mockData';

const FOOTBALL_KEY = import.meta.env.VITE_FOOTBALL_DATA_KEY;
const BALLDONTLIE_KEY = import.meta.env.VITE_BALLDONTLIE_KEY;

export async function fetchFootball() {
  if (!FOOTBALL_KEY) {
    console.warn('Missing VITE_FOOTBALL_DATA_KEY, using mock data');
    return { ...mockFootball, _source: 'mock' };
  }

  // Use proxy in dev to avoid CORS
  // Fetch all matches for today (Scheduled, Live, Finished) to ensure we see data
  const url = '/api/football/matches';

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Auth-Token': FOOTBALL_KEY
      }
    });

    if (res.status === 429) {
      console.warn('Football API rate limit reached (429). Using mock data.');
      return { ...mockFootball, _source: 'mock' };
    }

    if (!res.ok) throw new Error(`Football API error: ${res.status}`);
    const data = await res.json();
    return { ...data, _source: 'api' };
  } catch (err) {
    console.error('Fetch error:', err);
    if (err.message.includes('429') || err.message.includes('Failed to fetch')) {
        return { ...mockFootball, _source: 'mock' };
    }
    throw err;
  }
}

export async function fetchNba() {
  if (!BALLDONTLIE_KEY) {
    console.warn('Missing VITE_BALLDONTLIE_KEY, using mock data');
    return { ...mockNba, _source: 'mock' };
  }

  // Fetch games from BallDontLie (v1 requires key now)
  // Using today's date or recent games
  const today = new Date().toISOString().split('T')[0];
  const url = `https://api.balldontlie.io/v1/games?dates[]=${today}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': BALLDONTLIE_KEY
      }
    });

    if (res.status === 429) {
      console.warn('NBA API rate limit reached (429). Using mock data.');
      return { ...mockNba, _source: 'mock' };
    }

    if (!res.ok) throw new Error(`NBA API error: ${res.status}`);
    const data = await res.json();
    return { ...data, _source: 'api' };
  } catch (err) {
    console.error('Fetch error:', err);
    if (err.message.includes('429')) return { ...mockNba, _source: 'mock' };
    throw err;
  }
}

export default { fetchFootball, fetchNba };