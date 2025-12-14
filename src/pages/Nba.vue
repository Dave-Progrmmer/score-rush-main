<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import api from '../api'

const loading = ref(false)
const error = ref(null)
const games = ref([])
const raw = ref(null)

let timer = null

async function load() {
  loading.value = true
  error.value = null
  try {
    const data = await api.fetchNba()
    raw.value = data
    if (Array.isArray(data)) games.value = data
    else if (Array.isArray(data?.data)) games.value = data.data
    else games.value = []
  } catch (err) {
    error.value = err.message || String(err)
  } finally {
    loading.value = false
  }
}

function teamName(team) {
  if (!team) return 'TBD'
  if (typeof team === 'string') return team
  return team.full_name || team.name || 'Unknown'
}

function teamLogo(team) {
  if (!team) return null
  // Use team abbreviation to construct logo URL from Turner Sports CDN
  const abbreviation = team.abbreviation || team.code
  if (abbreviation) {
    return `https://cdn.nba.com/logos/nba/${getNbaTeamId(abbreviation)}/primary/L/logo.svg`
  }
  return null
}

// Map team abbreviations to NBA team IDs for logo URLs
function getNbaTeamId(abbreviation) {
  const teamMap = {
    'ATL': '1610612737', 'BOS': '1610612738', 'BKN': '1610612751', 'CHA': '1610612766',
    'CHI': '1610612741', 'CLE': '1610612739', 'DAL': '1610612742', 'DEN': '1610612743',
    'DET': '1610612765', 'GSW': '1610612744', 'HOU': '1610612745', 'IND': '1610612754',
    'LAC': '1610612746', 'LAL': '1610612747', 'MEM': '1610612763', 'MIA': '1610612748',
    'MIL': '1610612749', 'MIN': '1610612750', 'NOP': '1610612740', 'NYK': '1610612752',
    'OKC': '1610612760', 'ORL': '1610612753', 'PHI': '1610612755', 'PHX': '1610612756',
    'POR': '1610612757', 'SAC': '1610612758', 'SAS': '1610612759', 'TOR': '1610612761',
    'UTA': '1610612762', 'WAS': '1610612764'
  }
  return teamMap[abbreviation] || '1610612737' // Default to ATL if not found
}

function getScore(g, side) {
  if (side === 'home') {
    return g.home_team_score ?? '-'
  }
  return g.visitor_team_score ?? '-'
}

function getGameDateTime(g) {
  if (!g || !g.date) return ''
  
  const gameDate = new Date(g.date)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const gameDay = new Date(gameDate.getFullYear(), gameDate.getMonth(), gameDate.getDate())
  
  const diffDays = Math.floor((gameDay - today) / (1000 * 60 * 60 * 24))
  
  const timeStr = gameDate.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit',
    hour12: false 
  })
  
  if (diffDays === 0) return `Today at ${timeStr}`
  if (diffDays === 1) return `Tomorrow at ${timeStr}`
  if (diffDays === -1) return `Yesterday at ${timeStr}`
  
  const dateStr = gameDate.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric' 
  })
  
  return `${dateStr} at ${timeStr}`
}

onMounted(() => {
  load()
  timer = setInterval(load, 30_000)
})

onUnmounted(() => {
  clearInterval(timer)
})
</script>

<template>
  <section class="section">
    <div class="header-bar">
      <div class="title-group">
        <h1 class="page-title">NBA Games</h1>
        <span class="badge" v-if="!loading">{{ games.length }} games</span>
      </div>
      <button @click="load" :disabled="loading" class="refresh-btn">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" :class="{ spinning: loading }">
          <path d="M14 8A6 6 0 1 1 8 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          <path d="M8 2L10 4L8 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        {{ loading ? 'Loading...' : 'Refresh' }}
      </button>
    </div>

    <div v-if="error" class="error-card">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="#ef4444" stroke-width="2"/>
        <path d="M12 8v4M12 16h.01" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/>
      </svg>
      <div>
        <h3>Error Loading Games</h3>
        <p>{{ error }}</p>
      </div>
    </div>

    <div v-else-if="loading && games.length === 0" class="loading-state">
      <div class="spinner"></div>
      <p>Loading games...</p>
    </div>

    <div v-else-if="games.length === 0" class="empty-state">
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="32" r="28" stroke="#475569" stroke-width="2"/>
        <path d="M20 26L32 38L44 26" stroke="#475569" stroke-width="2" fill="none"/>
      </svg>
      <h3>No Games Available</h3>
      <p>Check back later for NBA game updates</p>
    </div>

    <div v-else class="games-grid">
      <div v-for="(game, idx) in games" :key="idx" class="game-card">
        <div class="teams-container">
          <div class="team home">
            <div class="team-logo">
              <img v-if="teamLogo(game.home_team)" :src="teamLogo(game.home_team)" :alt="teamName(game.home_team)" />
              <div v-else class="logo-placeholder">
                <svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor">
                  <circle cx="16" cy="16" r="14" fill="currentColor" opacity="0.2"/>
                  <path d="M12 16L16 20L20 16L16 12L12 16Z" fill="currentColor"/>
                </svg>
              </div>
            </div>
            <div class="team-info">
              <div class="team-name">{{ teamName(game.home_team) }}</div>
            </div>
            <div class="team-score">{{ getScore(game, 'home') }}</div>
          </div>

          <div class="vs-divider">
            <span>VS</span>
          </div>

          <div class="team away">
            <div class="team-score">{{ getScore(game, 'away') }}</div>
            <div class="team-info">
              <div class="team-name">{{ teamName(game.visitor_team) }}</div>
            </div>
            <div class="team-logo">
              <img v-if="teamLogo(game.visitor_team)" :src="teamLogo(game.visitor_team)" :alt="teamName(game.visitor_team)" />
              <div v-else class="logo-placeholder">
                <svg width="32" height="32" viewBox="0 0 32 32" fill="currentColor">
                  <circle cx="16" cy="16" r="14" fill="currentColor" opacity="0.2"/>
                  <path d="M12 16L16 20L20 16L16 12L12 16Z" fill="currentColor"/>
                </svg>
              </div>
            </div>
          </div>
        </div>

        <div class="game-info">
          <span v-if="getGameDateTime(game)">{{ getGameDateTime(game) }}</span>
          <span v-else-if="game.league || game.season || game.date">{{ game.league || game.season || game.date }}</span>
        </div>
      </div>
    </div>

  </section>
</template>

<style scoped>
.section {
  max-width: 100%;
}

.header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2rem;
  flex-wrap: wrap;
  gap: 1rem;
}

.title-group {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.page-title {
  font-size: 2rem;
  font-weight: 700;
  color: #f1f5f9;
  margin: 0;
}

.badge {
  padding: 0.375rem 0.75rem;
  background: rgba(59, 130, 246, 0.1);
  color: #3b82f6;
  border-radius: 1rem;
  font-size: 0.875rem;
  font-weight: 600;
}

.refresh-btn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  background: linear-gradient(135deg, #3b82f6, #2563eb);
  color: white;
  border: none;
  border-radius: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
}

.refresh-btn:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(59, 130, 246, 0.4);
}

.refresh-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spinning {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.error-card {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1.5rem;
  background: rgba(239, 68, 68, 0.1);
  border: 1px solid rgba(239, 68, 68, 0.3);
  border-radius: 1rem;
  color: #f87171;
}

.error-card h3 {
  margin: 0 0 0.25rem 0;
  font-size: 1rem;
}

.error-card p {
  margin: 0;
  font-size: 0.875rem;
  opacity: 0.9;
}

.loading-state, .empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem 2rem;
  gap: 1rem;
}

.spinner {
  width: 48px;
  height: 48px;
  border: 4px solid rgba(59, 130, 246, 0.2);
  border-top-color: #3b82f6;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.empty-state h3 {
  margin: 0;
  color: #94a3b8;
  font-size: 1.5rem;
}

.empty-state p {
  margin: 0;
  color: #64748b;
}

.games-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(400px, 1fr));
  gap: 1.5rem;
}

@media (max-width: 768px) {
  .games-grid {
    grid-template-columns: 1fr;
  }
}

.game-card {
  background: rgba(30, 41, 59, 0.5);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 1rem;
  padding: 1.5rem;
  transition: all 0.3s;
}

.game-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 24px rgba(0, 0, 0, 0.3);
  border-color: rgba(59, 130, 246, 0.3);
}

.teams-container {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.team {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.team.away {
  flex-direction: row-reverse;
}

.team-logo {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
}

.team-logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.logo-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #475569;
}

.team-info {
  flex: 1;
  min-width: 0;
}

.team.away .team-info {
  text-align: right;
}

.team-name {
  font-size: 1.125rem;
  font-weight: 600;
  color: #f1f5f9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.team-score {
  font-size: 2rem;
  font-weight: 700;
  color: #3b82f6;
  min-width: 3rem;
  text-align: center;
}

.vs-divider {
  text-align: center;
  color: #475569;
  font-weight: 600;
  font-size: 0.875rem;
  padding: 0.5rem 0;
}

.game-info {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  text-align: center;
  font-size: 0.875rem;
  color: #94a3b8;
}

.debug-section {
  margin-top: 3rem;
  padding: 1rem;
  background: rgba(30, 41, 59, 0.5);
  border-radius: 0.75rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.debug-section summary {
  cursor: pointer;
  color: #94a3b8;
  font-weight: 600;
  padding: 0.5rem;
}

.debug-section pre {
  margin-top: 1rem;
  padding: 1rem;
  background: rgba(15, 23, 42, 0.8);
  border-radius: 0.5rem;
  overflow: auto;
  max-height: 400px;
  font-size: 0.75rem;
  color: #cbd5e1;
}
</style>