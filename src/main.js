import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import './style.css'
import App from './App.vue'

const routes = [
	{ path: '/', redirect: '/football' },
	{ path: '/football', component: () => import('./pages/Football.vue') },
	{ path: '/nba', component: () => import('./pages/Nba.vue') }
]

const router = createRouter({
	history: createWebHistory(),
	routes
})

createApp(App).use(router).mount('#app')
