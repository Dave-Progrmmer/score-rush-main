// Mock data matching football-data.org and BallDontLie structures

export const mockFootball = {
  matches: [
    {
      id: 1,
      status: 'IN_PLAY',
      minute: 65,
      competition: { name: 'Premier League', emblem: 'https://crests.football-data.org/PL.png' },
      homeTeam: { name: 'Manchester United', crest: 'https://crests.football-data.org/66.png' },
      awayTeam: { name: 'Liverpool', crest: 'https://crests.football-data.org/64.png' },
      score: {
        fullTime: { home: 1, away: 2 },
        duration: 'REGULAR'
      }
    },
    {
      id: 2,
      status: 'PAUSED',
      minute: 45,
      competition: { name: 'La Liga', emblem: 'https://crests.football-data.org/PD.png' },
      homeTeam: { name: 'Real Madrid', crest: 'https://crests.football-data.org/86.png' },
      awayTeam: { name: 'Barcelona', crest: 'https://crests.football-data.org/81.png' },
      score: {
        fullTime: { home: 0, away: 0 },
        duration: 'REGULAR'
      }
    }
  ]
};

export const mockNba = {
  data: [
    {
      id: 1,
      date: "2023-12-05",
      status: "Final",
      period: 4,
      time: "Final",
      home_team: { full_name: "Los Angeles Lakers", abbreviation: "LAL", name: "Lakers" },
      visitor_team: { full_name: "Boston Celtics", abbreviation: "BOS", name: "Celtics" },
      home_team_score: 110,
      visitor_team_score: 105,
      season: 2023
    },
    {
      id: 2,
      date: "2023-12-05",
      status: "3rd Qtr",
      period: 3,
      time: "8:22",
      home_team: { full_name: "Golden State Warriors", abbreviation: "GSW", name: "Warriors" },
      visitor_team: { full_name: "Phoenix Suns", abbreviation: "PHX", name: "Suns" },
      home_team_score: 88,
      visitor_team_score: 92,
      season: 2023
    }
  ]
};
