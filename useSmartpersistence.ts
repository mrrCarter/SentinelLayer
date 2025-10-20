/**
 * 🧠 Smart Persistence Hook - Best Practices Implementation
 * 
 * Key Principles:
 * 1. Separate data persistence from UI state
 * 2. Only cache meaningful user data, not UI states
 * 3. Clear and predictable cache lifecycle
 * 4. Non-invasive recovery notifications
 * 5. Maintain application flow continuity
 */

import { useCallback, useEffect, useState } from 'react'
import { getCachedAnalyses, getCachedUploadedImage, getCachedAddressInput } from '@/lib/persona-utils'
import { useAnalysisSession } from './usePersistedState'

interface SmartPersistenceState {
  hasUnsavedData: boolean
  hasPreviousSession: boolean
  shouldShowRecovery: boolean
}

export function useSmartPersistence() {
  const { session, updateSession, clearSession, isSessionValid } = useAnalysisSession()
  const [persistenceState, setPersistenceState] = useState<SmartPersistenceState>({
    hasUnsavedData: false,
    hasPreviousSession: false,
    shouldShowRecovery: false
  })

  // Check for meaningful data that should be persisted
  const hasAnalysisData = useCallback(() => {
    return Boolean(
      session.analysis && 
      session.analysis.score && 
      session.uploadedImage && 
      session.addressInput?.trim()
    )
  }, [session])

  // Check for recoverable incomplete data
  const hasRecoverableData = useCallback(() => {
    return Boolean(
      (session.uploadedImage && !session.analysis) || // Image but no analysis
      (session.addressInput?.trim() && !session.analysis) || // Address but no analysis
      (session.analysis && !session.uploadedImage) // Analysis but lost image
    )
  }, [session])

  // Determine if user should see recovery notification
  useEffect(() => {
    const hasData = hasRecoverableData()
    const isValid = Boolean(isSessionValid())
    const hasComplete = hasAnalysisData()
    
    setPersistenceState({
      hasUnsavedData: hasData && !hasComplete,
      hasPreviousSession: isValid && (hasData || hasComplete),
      shouldShowRecovery: hasData && !hasComplete && isValid
    })
  }, [hasRecoverableData, hasAnalysisData, isSessionValid])

  // Smart cache clearing - only clear when appropriate
  const smartClearCache = useCallback(() => {
    console.log('🧹 Smart cache clear: Removing all stored data')
    clearSession()
    
    // Also clear the fallback cache
    if (typeof window !== 'undefined') {
      localStorage.removeItem('curbscore_cached_image')
      localStorage.removeItem('curbscore_cached_address')
      localStorage.removeItem('curbscore_cached_persona')
      localStorage.removeItem('curbscore_cached_analyses')
      localStorage.removeItem('curbscore_user_preferences')
    }
    
    setPersistenceState({
      hasUnsavedData: false,
      hasPreviousSession: false,
      shouldShowRecovery: false
    })
  }, [clearSession])

  // Save analysis state (this maintains the current flow)
  const saveAnalysisState = useCallback((data: {
    uploadedImage?: string | null
    addressInput?: string
    analysis?: any
    marketingData?: any
  }) => {
    updateSession({
      ...data,
      lastUpdated: Date.now()
    })
  }, [updateSession])

  // Get current analysis state for flow continuation
  const getAnalysisState = useCallback(() => {
    // Attempt to hydrate full analysis from local cache if session contains only minimal metadata
    let hydratedAnalysis: any = session.analysis
    try {
      const cached = getCachedAnalyses()
      if (cached && cached.length) {
        // Prefer exact id match
        const byId = session.analysis?.id ? cached.find((a: any) => a.id === session.analysis!.id) : null
        hydratedAnalysis = byId || hydratedAnalysis || cached[cached.length - 1]
      }
    } catch {}

    // Recover uploaded image and address if missing in session
    const image = session.uploadedImage || getCachedUploadedImage() || null
    const address = session.addressInput || getCachedAddressInput() || ''

    return {
      uploadedImage: image,
      addressInput: address,
      analysis: hydratedAnalysis,
      marketingData: session.marketingData,
      hasCompleteAnalysis: Boolean(hydratedAnalysis && image && address?.trim()),
      canContinueToPreview: Boolean(hydratedAnalysis && hydratedAnalysis.score)
    }
  }, [session, hasAnalysisData])

  // Non-invasive recovery - only show when truly needed
  const dismissRecovery = useCallback(() => {
    setPersistenceState(prev => ({
      ...prev,
      shouldShowRecovery: false
    }))
  }, [])

  return {
    // State
    persistenceState,
    session,
    
    // Actions
    saveAnalysisState,
    smartClearCache,
    dismissRecovery,
    getAnalysisState,
    
    // Helpers
    hasAnalysisData: hasAnalysisData(),
    hasRecoverableData: hasRecoverableData(),
    isSessionValid: isSessionValid()
  }
}