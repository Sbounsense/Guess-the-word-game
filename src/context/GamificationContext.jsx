import { createContext, useContext, useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase.js'
import { calcSessionXP, calcSessionPoints, checkNewBadges } from '../utils/gamification.js'
import { updateStreak } from '../utils/streaks.js'
import { BADGE_DEFS } from '../data/badges.js'
import { useAuth } from './AuthContext.jsx'

const GamificationContext = createContext(null)

const defaultStats = (userId) => ({
  userId,
  totalXP: 0,
  weeklyPoints: 0,
  currentStreak: 0,
  longestStreak: 0,
  lastStudyDate: null,
  streakFreezes: 0,
  badges: [],
  totalCorrect: 0,
  totalSessions: 0,
})

export function GamificationProvider({ children }) {
  const { currentUser } = useAuth()
  const [gamMap, setGamMap]     = useState({})
  const [loading, setLoading]   = useState(false)
  const [toast, setToast]       = useState(null)
  const [newBadges, setNewBadges] = useState([])

  // Prevent concurrent fetch calls triggered by rapid auth state changes
  const fetchingRef = useRef(false)

  useEffect(() => {
    if (!currentUser) {
      setGamMap({})
      return
    }

    if (fetchingRef.current) return
    fetchingRef.current = true
    setLoading(true)

    supabase.from('gamification').select('*').then(({ data, error }) => {
      fetchingRef.current = false
      setLoading(false)
      if (error) {
        console.error('[Gamification] Failed to load stats:', error.message)
        return
      }
      if (data) {
        const map = {}
        data.forEach(row => { map[row.userId] = { ...row, badges: row.badges || [] } })
        setGamMap(map)
      }
    }).catch(err => {
      fetchingRef.current = false
      setLoading(false)
      console.error('[Gamification] Unexpected fetch error:', err)
    })
  }, [currentUser])

  const getUserStats = (userId) => gamMap[userId] || defaultStats(userId)

  const recordSession = async (userId, { correct, total, isPerfect }) => {
    let stats = { ...getUserStats(userId) }
    stats = updateStreak(stats)

    // isFirstSession: the user has never completed a session before
    const isFirstSession = (stats.totalSessions || 0) === 0
    const xp  = calcSessionXP(correct, total, isFirstSession)
    const pts = calcSessionPoints(correct, total)

    stats.totalXP      = (stats.totalXP      || 0) + xp
    stats.weeklyPoints = (stats.weeklyPoints  || 0) + pts
    stats.totalCorrect = (stats.totalCorrect  || 0) + correct
    stats.totalSessions = (stats.totalSessions || 0) + 1
    // Ephemeral flag used only by badge conditions in this call; never persisted
    stats._lastSessionPerfect = isPerfect

    const earned = checkNewBadges(stats, BADGE_DEFS)
    if (earned.length > 0) {
      stats.badges = [...(stats.badges || []), ...earned]
      setNewBadges(earned)
    }

    const { _lastSessionPerfect, ...statsToSave } = stats
    const { error } = await supabase
      .from('gamification')
      .upsert({ ...statsToSave, userId })
    if (error) {
      console.error('[Gamification] Failed to save session:', error.message)
      // Still update local state so the UI reflects the session immediately;
      // the next successful save will persist the correct values.
    }

    setGamMap(prev => ({ ...prev, [userId]: { ...statsToSave, badges: statsToSave.badges || [] } }))

    setToast({ xp, pts })
    setTimeout(() => setToast(null), 2500)

    return { xp, pts, earned }
  }

  const dismissBadges = () => setNewBadges([])

  const getAllStats = () => gamMap

  return (
    <GamificationContext.Provider value={{ getUserStats, getAllStats, recordSession, loading, toast, newBadges, dismissBadges }}>
      {children}
    </GamificationContext.Provider>
  )
}

export const useGamification = () => useContext(GamificationContext)
