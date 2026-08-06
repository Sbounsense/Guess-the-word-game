import { useState, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase.js'
import { genId } from '../utils/id.js'

// Anti-cheat guard for test sessions. When the student leaves the page
// (switches tab, minimizes, navigates away) while the test is active, a
// `test_blocks` row is created: the teacher gets notified and the test stays
// blocked until the teacher flips `blocked` to false. The student cannot
// unblock themselves (enforced by RLS — students only have INSERT rights).
//
// A localStorage flag backs up the violation so closing the page before the
// insert reaches the server still results in a block on the next visit.
export function useTestGuard({ testId, testType, studentId, active, getTimeLeft, onResume }) {
  const [block, _setBlock] = useState(null)
  const blockRef  = useRef(null)
  const activeRef = useRef(active)
  activeRef.current = active
  const onResumeRef = useRef(onResume)
  onResumeRef.current = onResume

  const flagKey = `test_block_${testType}_${testId}_${studentId}`
  const setBlock = (row) => { blockRef.current = row; _setBlock(row) }

  useEffect(() => {
    if (!testId || !studentId) return
    let cancelled = false

    const reportViolation = async () => {
      if (blockRef.current) return
      const row = {
        id: genId('blk'),
        test_id: testId,
        test_type: testType,
        student_id: studentId,
        blocked: true,
        reason: 'left_test',
        time_left: Math.max(0, Math.round(getTimeLeft?.() ?? 0)),
      }
      // Block locally right away — don't wait for the network.
      localStorage.setItem(flagKey, '1')
      setBlock(row)
      const { data, error } = await supabase.from('test_blocks').insert(row).select().single()
      if (!error && data && !cancelled) setBlock(data)
    }

    const resume = (row) => {
      localStorage.removeItem(flagKey)
      const timeLeft = blockRef.current?.time_left ?? row?.time_left
      setBlock(null)
      onResumeRef.current?.(timeLeft)
    }

    // On mount: restore an active block (reload while blocked, or the page
    // was closed before the violation insert reached the server).
    const checkExisting = async () => {
      const { data, error } = await supabase.from('test_blocks')
        .select('*')
        .eq('test_id', testId)
        .eq('student_id', studentId)
        .eq('blocked', true)
        .order('created_at', { ascending: false })
        .limit(1)
      if (cancelled || error) return
      if (data?.length) setBlock(data[0])
      else if (localStorage.getItem(flagKey) && activeRef.current) reportViolation()
    }
    checkExisting()

    const onVisibility = () => {
      if (document.hidden && activeRef.current && !blockRef.current) reportViolation()
    }
    document.addEventListener('visibilitychange', onVisibility)

    // Live resume the moment the teacher unblocks.
    const channel = supabase.channel(`test-guard-${testId}-${studentId}`)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'test_blocks',
        filter: `student_id=eq.${studentId}`,
      }, (payload) => {
        const row = payload.new
        if (row.test_id !== testId || row.blocked) return
        if (blockRef.current && blockRef.current.id !== row.id) return
        if (blockRef.current) resume(row)
      })
      .subscribe()

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      supabase.removeChannel(channel)
    }
  }, [testId, testType, studentId])

  // Polling fallback while blocked, in case the realtime channel drops. Also
  // re-sends the violation if the original insert never landed.
  useEffect(() => {
    const blockId = block?.id
    if (!blockId) return
    const iv = setInterval(async () => {
      const { data, error } = await supabase.from('test_blocks')
        .select('*').eq('id', blockId).maybeSingle()
      if (error) return
      if (!data) { await supabase.from('test_blocks').insert(blockRef.current); return }
      if (!data.blocked) {
        localStorage.removeItem(flagKey)
        const timeLeft = blockRef.current?.time_left ?? data.time_left
        setBlock(null)
        onResumeRef.current?.(timeLeft)
      }
    }, 10000)
    return () => clearInterval(iv)
  }, [block?.id])

  // Call after the test is submitted so a stale flag can't block a new visit.
  const clearGuard = () => localStorage.removeItem(flagKey)

  return { blocked: !!block, block, clearGuard }
}
