<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import api from '../api'

const loading = ref(false)
const error = ref(null)
const matches = ref([])
const raw = ref(null)
const filter = ref('all') // all, live, scheduled

let timer = null

async function load() {
  loading.value = true
  error.value = null
  try {
    const data = await api.fetchFootball()
    raw.value = data
    
    console.log('Football API Response:', data)
    
    // Try multiple data structures
    let extractedMatches = []
    
    if (Array.isArray(data)) {
      extractedMatches = data
    } else if (data && typeof data === 'object') {
      // Try different possible response structures
      if (Array.isArray(data.matches)) extractedMatches = data.matches
      else if (Array.isArray(data.response?.live)) extractedMatches = data.response.live
      else if (Array.isArray(data.response?.matches)) extractedMatches = data.response.matches
      else if (Array.isArray(data.response)) extractedMatches = data.response
      else if (Array.isArray(data.live)) extractedMatches = data.live
      else if (Array.isArray(data.data)) extractedMatches = data.data
      else if (Array.isArray(data.result)) extractedMatches = data.result
    }
    
    matches.value = extractedMatches
    console.log('Extracted matches:', extractedMatches.length)
    
  } catch (err) {
    console.error('Football API Error:', err)
    error.value = err.message || String(err)
  } finally {
    loading.value = false
  }
}

function teamName(side) {
  if (!side) return 'TBD'
  if (typeof side === 'string') return side
  if (typeof side === 'object') {
    return side.name || side.longName || side.fullName || side.teamName || side.shortName || side.title || side.caption || 'Unknown'
  }
  return 'Unknown'
}

function teamLogo(side) {
  if (!side) return null
  if (typeof side === 'object') {
    return side.logo || side.image || side.badge || side.crest || null
  }
  return null
}

function getScore(m, side) {
  // Handle undefined/null match
  if (!m) return '-'
  
  const tryNum = v => {
    if (v === undefined || v === null || v === '') return null
    const num = Number(v)
    return isNaN(num) ? null : num
  }
  
  if (side === 'home') {
    const candidates = [
      tryNum(m.homeScore),
      tryNum(m.home_score),
      tryNum(m.home?.score),
      tryNum(m.home?.goals),
      tryNum(m.score?.home),
      tryNum(m.home?.fulltime),
      tryNum(m.homeGoals),
      tryNum(m.home_goals)
    ]
    for (const c of candidates) if (c !== null) return c
  } else {
    const candidates = [
      tryNum(m.awayScore),
      tryNum(m.away_score),
      tryNum(m.away?.score),
      tryNum(m.away?.goals),
      tryNum(m.score?.away),
      tryNum(m.away?.fulltime),
      tryNum(m.awayGoals),
      tryNum(m.away_goals)
    ]
    for (const c of candidates) if (c !== null) return c
  }
  
  // Try parsing score string like "2 - 1"
  if (typeof m.score === 'string' && m.score.includes('-')) {
    const parts = m.score.split('-').map(s => s.trim())
    if (parts.length === 2) {
      const num = tryNum(parts[side === 'home' ? 0 : 1])
      if (num !== null) return num
    }
  }
  
  return '-'
}

function getStatus(m) {
  if (!m) return 'Scheduled'
  const status = m.liveTime?.short || m.status || m.matchStatus || m.time || m.minute || m.period || m.state || 'Scheduled'
  return String(status)
}

function getLeague(m) {
  if (!m) return ''
  
  // Try to get league name from various sources
  let leagueName = m.league?.name || m.competition || m.leagueName || m.tournament || ''
  
  // If we got an object instead of string, skip it
  if (leagueName && typeof leagueName === 'object') {
    leagueName = ''
  }
  
  // Convert to string and check
  leagueName = String(leagueName || '')
  
  // If still no league name but we have tournament stage
  if (!leagueName && m.tournamentStage && m.tournamentStage !== '20') {
    const stage = String(m.tournamentStage)
    if (stage === 'final') return 'Final'
    if (stage === '1/2') return 'Semi-Final'
    if (stage === '1/4') return 'Quarter-Final'
    return `Round ${stage}`
  }
  
  return leagueName
}

function isLive(m) {
  const status = getStatus(m).toLowerCase()
  return status.includes("'") || status.includes('live') || status === 'ht' || status.includes('half')
}

function isFinished(m) {
  const status = getStatus(m).toLowerCase()
  return status === 'ft' || status === 'finished' || status === 'full-time'
}

function getMatchDateTime(m) {
  if (!m || !m.utcDate) return ''
  
  const matchDate = new Date(m.utcDate)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const matchDay = new Date(matchDate.getFullYear(), matchDate.getMonth(), matchDate.getDate())
  
  const diffDays = Math.floor((matchDay - today) / (1000 * 60 * 60 * 24))
  
  const timeStr = matchDate.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit',
    hour12: false 
  })
  
  if (diffDays === 0) return `Today at ${timeStr}`
  if (diffDays === 1) return `Tomorrow at ${timeStr}`
  if (diffDays === -1) return `Yesterday at ${timeStr}`
  
  const dateStr = matchDate.toLocaleDateString('en-US', { 
    month: 'short', 
    day: 'numeric' 
  })
  
  return `${dateStr} at ${timeStr}`
}

const filteredMatches = computed(() => {
  if (filter.value === 'all') return matches.value
  if (filter.value === 'live') return matches.value.filter(m => isLive(m))
  if (filter.value === 'finished') return matches.value.filter(m => isFinished(m))
  return matches.value
})

const liveCount = computed(() => matches.value.filter(m => isLive(m)).length)
const finishedCount = computed(() => matches.value.filter(m => isFinished(m)).length)

// Reset filter to 'all' when matches change if current filter shows no results
const ensureValidFilter = () => {
  if (filter.value === 'live' && liveCount.value === 0) filter.value = 'all'
  if (filter.value === 'finished' && finishedCount.value === 0) filter.value = 'all'
}

onMounted(() => {
  load()
  timer = setInterval(load, 30_000)
})

onUnmounted(() => {
  clearInterval(timer)
})

// Watch matches to ensure valid filter
const unwatchMatches = onMounted(() => {
  const stopWatch = () => {
    ensureValidFilter()
  }
  return stopWatch
})
</script>

<template>
  <section class="section">
    <!-- Hero Header -->
    <div class="hero">
      <div class="hero-content">
        <div class="hero-icon">
          <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
            <circle cx="32" cy="32" r="28" stroke="url(#gradient1)" stroke-width="3"/>
            <path d="M32 8v48M8 32h48" stroke="url(#gradient1)" stroke-width="2"/>
            <circle cx="32" cy="32" r="20" stroke="url(#gradient1)" stroke-width="1.5" opacity="0.5"/>
            <circle cx="32" cy="32" r="12" stroke="url(#gradient1)" stroke-width="1.5" opacity="0.3"/>
            <defs>
              <linearGradient id="gradient1" x1="0" y1="0" x2="64" y2="64">
                <stop offset="0%" stop-color="#10b981"/>
                <stop offset="100%" stop-color="#3b82f6"/>
              </linearGradient>
            </defs>
          </svg>
        </div>
        <div class="hero-text">
          <h1>Live Football</h1>
          <p>Real-time scores and match updates from around the world</p>
        </div>
      </div>
      <button @click="load" :disabled="loading" class="refresh-btn">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" :class="{ spinning: loading }">
          <path d="M16 9A7 7 0 1 1 9 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          <path d="M9 2L11 4L9 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        {{ loading ? 'Refreshing' : 'Refresh' }}
      </button>
    </div>

    <!-- Filter Tabs - Only show if we have matches in different states -->
    <div class="filter-bar" v-if="matches.length > 0 && (liveCount > 0 || finishedCount > 0)">
      <button 
        @click="filter = 'all'" 
        :class="['filter-tab', { active: filter === 'all' }]"
      >
        All Matches
        <span class="count">{{ matches.length }}</span>
      </button>
      <button 
        v-if="liveCount > 0"
        @click="filter = 'live'" 
        :class="['filter-tab', { active: filter === 'live' }]"
      >
        <span class="live-dot"></span>
        Live Now
        <span class="count">{{ liveCount }}</span>
      </button>
      <button 
        v-if="finishedCount > 0"
        @click="filter = 'finished'" 
        :class="['filter-tab', { active: filter === 'finished' }]"
      >
        Finished
        <span class="count">{{ finishedCount }}</span>
      </button>
    </div>

    <!-- Error State -->
    <div v-if="error" class="error-card">
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="20" stroke="#ef4444" stroke-width="2.5"/>
        <path d="M24 16v12M24 32h.01" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/>
      </svg>
      <div class="error-content">
        <h3>Unable to Load Matches</h3>
        <p>{{ error }}</p>
        <button @click="load" class="retry-btn">Try Again</button>
      </div>
    </div>

    <!-- Loading State -->
    <div v-else-if="loading && matches.length === 0" class="loading-state">
      <div class="loading-spinner"></div>
      <p>Loading matches...</p>
    </div>

    <!-- Empty State -->
    <div v-else-if="filteredMatches.length === 0" class="empty-state">
      <svg width="80" height="80" viewBox="0 0 80 80" fill="none">
        <circle cx="40" cy="40" r="35" stroke="#475569" stroke-width="2.5" stroke-dasharray="8 8"/>
        <path d="M40 20v40M20 40h40" stroke="#475569" stroke-width="2" opacity="0.5"/>
      </svg>
      <h3>{{ filter === 'all' ? 'No Matches Available' : filter === 'live' ? 'No Live Matches' : 'No Finished Matches' }}</h3>
      <p>{{ filter === 'all' ? 'Check back later for live updates' : 'Try a different filter' }}</p>
    </div>

    <!-- Matches Grid -->
    <div v-else class="matches-container">
      <div class="matches-grid">
        <article 
          v-for="(match, idx) in filteredMatches" 
          :key="idx" 
          :class="['match-card', { 
            'is-live': isLive(match),
            'is-finished': isFinished(match)
          }]"
        >
          <!-- Match Header -->
          <div class="match-header" v-if="getLeague(match) && typeof getLeague(match) === 'string' && getLeague(match) !== '[object Object]'">
            <div class="header-left">
              <span class="league-name">{{ getLeague(match) }}</span>
              <span class="match-datetime" v-if="getMatchDateTime(match)">{{ getMatchDateTime(match) }}</span>
            </div>
            <div :class="['status-pill', { 
              'live': isLive(match),
              'finished': isFinished(match)
            }]">
              <span class="status-dot" v-if="isLive(match)"></span>
              {{ getStatus(match) }}
            </div>
          </div>

          <div class="match-header-simple" v-else>
            <span class="match-datetime" v-if="getMatchDateTime(match)">{{ getMatchDateTime(match) }}</span>
            <div :class="['status-pill-only', { 
              'live': isLive(match),
              'finished': isFinished(match)
            }]">
              <span class="status-dot" v-if="isLive(match)"></span>
              {{ getStatus(match) }}
            </div>
          </div>

          <!-- Teams -->
          <div class="teams-section">
            <!-- Home Team -->
            <div class="team-row">
              <div class="team-identity">
                <div class="team-logo-wrapper">
                  <img 
                    v-if="teamLogo(match.homeTeam)" 
                    :src="teamLogo(match.homeTeam)" 
                    :alt="teamName(match.homeTeam)"
                    class="team-logo"
                  />
                  <div v-else class="logo-placeholder home">
                    <svg width="40" height="40" viewBox="0 0 40 40" fill="currentColor">
                      <circle cx="20" cy="20" r="18" fill="currentColor" opacity="0.15"/>
                      <path d="M20 8L26 14L20 20L14 14L20 8Z" fill="currentColor" opacity="0.6"/>
                    </svg>
                  </div>
                </div>
                <div class="team-details">
                  <h3 class="team-name">{{ teamName(match.homeTeam) }}</h3>
                </div>
              </div>
              <div class="team-score">{{ getScore(match, 'home') }}</div>
            </div>

            <!-- Divider -->
            <div class="score-divider">
              <div class="divider-line"></div>
              <span class="vs-text">VS</span>
              <div class="divider-line"></div>
            </div>

            <!-- Away Team -->
            <div class="team-row">
              <div class="team-identity">
                <div class="team-logo-wrapper">
                  <img 
                    v-if="teamLogo(match.awayTeam)" 
                    :src="teamLogo(match.awayTeam)" 
                    :alt="teamName(match.awayTeam)"
                    class="team-logo"
                  />
                  <div v-else class="logo-placeholder away">
                    <svg width="40" height="40" viewBox="0 0 40 40" fill="currentColor">
                      <circle cx="20" cy="20" r="18" fill="currentColor" opacity="0.15"/>
                      <path d="M20 8L26 14L20 20L14 14L20 8Z" fill="currentColor" opacity="0.6"/>
                    </svg>
                  </div>
                </div>
                <div class="team-details">
                  <h3 class="team-name">{{ teamName(match.awayTeam) }}</h3>
                </div>
              </div>
              <div class="team-score">{{ getScore(match, 'away') }}</div>
            </div>
          </div>

          <!-- Match Footer -->
          <div class="match-footer" v-if="isLive(match)">
            <div class="live-indicator">
              <div class="pulse-ring"></div>
              <div class="pulse-ring delay-1"></div>
              <div class="pulse-ring delay-2"></div>
            </div>
          </div>
        </article>
      </div>
    </div>

    <!-- Debug Section -->
    <details v-if="raw && matches.length === 0" class="debug-section" open>
      <summary>🔍 Debug Info ({{ matches.length }} matches found)</summary>
      <div class="debug-info">
        <p><strong>API Response Type:</strong> {{ typeof raw }}</p>
        <p><strong>Is Array:</strong> {{ Array.isArray(raw) ? 'Yes' : 'No' }}</p>
        <p v-if="raw && typeof raw === 'object'"><strong>Keys:</strong> {{ Object.keys(raw).join(', ') }}</p>
        <p><strong>Matches Extracted:</strong> {{ matches.length }}</p>
        <p v-if="matches.length > 0"><strong>First Match Keys:</strong> {{ Object.keys(matches[0] || {}).join(', ') }}</p>
      </div>
      <pre>{{ JSON.stringify(raw, null, 2).slice(0, 2000) }}...</pre>
    </details>
  </section>
</template>

<style scoped>
.section {
  max-width: 100%;
}

/* Hero Section */
.hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2rem;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(59, 130, 246, 0.1));
  border-radius: 1.5rem;
  margin-bottom: 2rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
  gap: 2rem;
  flex-wrap: wrap;
}

.hero-content {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}

.hero-icon {
  animation: float 3s ease-in-out infinite;
}

@keyframes float {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-10px); }
}

.hero-text h1 {
  font-size: 2.5rem;
  font-weight: 800;
  margin: 0 0 0.5rem 0;
  background: linear-gradient(135deg, #10b981, #3b82f6);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.hero-text p {
  margin: 0;
  color: #94a3b8;
  font-size: 1rem;
}

.refresh-btn {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  padding: 1rem 2rem;
  background: linear-gradient(135deg, #10b981, #059669);
  color: white;
  border: none;
  border-radius: 1rem;
  font-weight: 700;
  font-size: 1rem;
  cursor: pointer;
  transition: all 0.3s;
  box-shadow: 0 8px 16px rgba(16, 185, 129, 0.3);
}

.refresh-btn:hover:not(:disabled) {
  transform: translateY(-3px);
  box-shadow: 0 12px 24px rgba(16, 185, 129, 0.4);
}

.refresh-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
  transform: none;
}

.spinning {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

/* Filter Bar */
.filter-bar {
  display: flex;
  gap: 1rem;
  margin-bottom: 2rem;
  padding: 0.5rem;
  background: rgba(30, 41, 59, 0.4);
  border-radius: 1rem;
  border: 1px solid rgba(255, 255, 255, 0.05);
  flex-wrap: wrap;
}

.filter-tab {
  flex: 1;
  min-width: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.875rem 1.5rem;
  background: transparent;
  color: #94a3b8;
  border: none;
  border-radius: 0.75rem;
  font-weight: 600;
  font-size: 0.95rem;
  cursor: pointer;
  transition: all 0.2s;
}

.filter-tab:hover {
  background: rgba(255, 255, 255, 0.05);
  color: #e2e8f0;
}

.filter-tab.active {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(59, 130, 246, 0.2));
  color: #10b981;
  box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.3);
}

.live-dot {
  width: 8px;
  height: 8px;
  background: #10b981;
  border-radius: 50%;
  animation: pulse-dot 2s ease-in-out infinite;
}

@keyframes pulse-dot {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

.count {
  padding: 0.25rem 0.625rem;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 0.5rem;
  font-size: 0.875rem;
  font-weight: 700;
}

.filter-tab.active .count {
  background: rgba(16, 185, 129, 0.2);
  color: #10b981;
}

/* States */
.error-card {
  display: flex;
  align-items: center;
  gap: 2rem;
  padding: 3rem;
  background: rgba(239, 68, 68, 0.05);
  border: 2px solid rgba(239, 68, 68, 0.2);
  border-radius: 1.5rem;
  text-align: left;
}

.error-content h3 {
  margin: 0 0 0.5rem 0;
  font-size: 1.5rem;
  color: #f87171;
}

.error-content p {
  margin: 0 0 1rem 0;
  color: #fca5a5;
  font-size: 0.95rem;
}

.retry-btn {
  padding: 0.75rem 1.5rem;
  background: #ef4444;
  color: white;
  border: none;
  border-radius: 0.75rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.retry-btn:hover {
  background: #dc2626;
  transform: translateY(-2px);
}

.loading-state, .empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 5rem 2rem;
  gap: 1.5rem;
}

.loading-spinner {
  width: 60px;
  height: 60px;
  border: 5px solid rgba(16, 185, 129, 0.2);
  border-top-color: #10b981;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

.empty-state h3 {
  margin: 0;
  color: #cbd5e1;
  font-size: 1.75rem;
  font-weight: 700;
}

.empty-state p {
  margin: 0;
  color: #64748b;
  font-size: 1rem;
}

/* Matches Grid */
.matches-container {
  margin-bottom: 2rem;
}

.matches-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(420px, 1fr));
  gap: 1.5rem;
}

@media (max-width: 768px) {
  .matches-grid {
    grid-template-columns: 1fr;
  }
}

/* Match Card */
.match-card {
  position: relative;
  background: linear-gradient(135deg, rgba(30, 41, 59, 0.6), rgba(30, 41, 59, 0.3));
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 1.25rem;
  padding: 1.75rem;
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
  overflow: hidden;
}

.match-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: linear-gradient(90deg, transparent, #475569, transparent);
  opacity: 0;
  transition: opacity 0.3s;
}

.match-card:hover {
  transform: translateY(-8px) scale(1.02);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.4);
  border-color: rgba(16, 185, 129, 0.4);
}

.match-card:hover::before {
  opacity: 1;
}

.match-card.is-live {
  border-color: rgba(16, 185, 129, 0.5);
  box-shadow: 0 0 30px rgba(16, 185, 129, 0.2);
}

.match-card.is-live::before {
  background: linear-gradient(90deg, transparent, #10b981, transparent);
  opacity: 1;
}

.match-card.is-finished {
  opacity: 0.8;
}

/* Match Header */
.match-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}

.match-header-simple {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  gap: 1rem;
}

.header-left {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.league-name {
  font-size: 0.8rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.match-datetime {
  font-size: 0.75rem;
  font-weight: 500;
  color: #94a3b8;
}

.status-pill, .status-pill-only {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: rgba(100, 116, 139, 0.2);
  color: #cbd5e1;
  border-radius: 2rem;
  font-size: 0.875rem;
  font-weight: 700;
  border: 1px solid rgba(100, 116, 139, 0.3);
}

.status-pill.live, .status-pill-only.live {
  background: rgba(16, 185, 129, 0.15);
  color: #10b981;
  border-color: rgba(16, 185, 129, 0.4);
}

.status-pill.finished, .status-pill-only.finished {
  background: rgba(100, 116, 139, 0.1);
  color: #94a3b8;
  border-color: rgba(100, 116, 139, 0.2);
}

.status-dot {
  width: 8px;
  height: 8px;
  background: #10b981;
  border-radius: 50%;
  animation: pulse-dot 2s ease-in-out infinite;
}

/* Teams Section */
.teams-section {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.team-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.team-identity {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex: 1;
  min-width: 0;
}

.team-logo-wrapper {
  flex-shrink: 0;
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.03);
  border-radius: 0.875rem;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.team-logo {
  width: 44px;
  height: 44px;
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

.team-details {
  flex: 1;
  min-width: 0;
}

.team-name {
  margin: 0 0 0.25rem 0;
  font-size: 1.125rem;
  font-weight: 700;
  color: #f1f5f9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.team-label {
  font-size: 0.75rem;
  color: #64748b;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.team-score {
  font-size: 2.25rem;
  font-weight: 800;
  color: #10b981;
  min-width: 4rem;
  text-align: center;
  font-feature-settings: 'tnum';
  text-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
}

.is-finished .team-score {
  color: #64748b;
  text-shadow: none;
}

/* Divider */
.score-divider {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.5rem 0;
}

.divider-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent);
}

.vs-text {
  font-size: 0.75rem;
  font-weight: 800;
  color: #475569;
  letter-spacing: 0.1em;
}

/* Match Footer */
.match-footer {
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid rgba(255, 255, 255, 0.05);
  display: flex;
  justify-content: center;
}

.live-indicator {
  position: relative;
  width: 40px;
  height: 40px;
}

.pulse-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 12px;
  height: 12px;
  margin: -6px 0 0 -6px;
  border: 2px solid #10b981;
  border-radius: 50%;
  animation: pulse-ring 2s ease-out infinite;
}

.pulse-ring.delay-1 {
  animation-delay: 0.5s;
}

.pulse-ring.delay-2 {
  animation-delay: 1s;
}

@keyframes pulse-ring {
  0% {
    transform: scale(0.5);
    opacity: 1;
  }
  100% {
    transform: scale(2.5);
    opacity: 0;
  }
}

/* Debug Section */
.debug-section {
  margin-top: 3rem;
  padding: 1.5rem;
  background: rgba(30, 41, 59, 0.4);
  border-radius: 1rem;
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.debug-section summary {
  cursor: pointer;
  color: #94a3b8;
  font-weight: 700;
  padding: 0.75rem;
  font-size: 1rem;
}

.debug-section summary:hover {
  color: #cbd5e1;
}

.debug-info {
  margin-top: 1rem;
  padding: 1rem;
  background: rgba(16, 185, 129, 0.1);
  border-radius: 0.5rem;
  border: 1px solid rgba(16, 185, 129, 0.2);
}

.debug-info p {
  margin: 0.5rem 0;
  color: #cbd5e1;
  font-size: 0.875rem;
  font-family: monospace;
}

.debug-info strong {
  color: #10b981;
}

.debug-section pre {
  margin-top: 1rem;
  padding: 1.5rem;
  background: rgba(15, 23, 42, 0.9);
  border-radius: 0.75rem;
  overflow: auto;
  max-height: 500px;
  font-size: 0.8rem;
  color: #cbd5e1;
  line-height: 1.6;
}

/* Responsive */
@media (max-width: 640px) {
  .hero {
    padding: 1.5rem;
  }
  
  .hero-text h1 {
    font-size: 1.75rem;
  }
  
  .hero-text p {
    font-size: 0.875rem;
  }
  
  .refresh-btn {
    padding: 0.875rem 1.5rem;
    font-size: 0.95rem;
  }
  
  .team-name {
    font-size: 1rem;
  }
  
  .team-score {
    font-size: 1.75rem;
    min-width: 3rem;
  }
}
</style>