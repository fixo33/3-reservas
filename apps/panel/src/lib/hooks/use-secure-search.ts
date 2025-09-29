'use client'

import { useMemo, useState } from 'react'
import { useGeneratePhoneHash } from '@/lib/api/customers'

export function useSecureSearch() {
  const [isGeneratingHash, setIsGeneratingHash] = useState(false)
  const generatePhoneHashMutation = useGeneratePhoneHash()

  const maskPhoneNumber = (phoneE164: string): string => {
    // Mask phone number for PII compliance
    // Example: +34612345678 -> +34 6XX XXX X78
    if (!phoneE164 || phoneE164.length < 8) return phoneE164

    const countryCode = phoneE164.slice(0, 3) // Assuming 2-3 digit country code
    const number = phoneE164.slice(3)

    if (number.length < 6) return phoneE164

    const firstDigit = number[0]
    const lastTwoDigits = number.slice(-2)
    const middleLength = number.length - 3

    const maskedMiddle = 'X'.repeat(Math.min(middleLength, 6))

    return `${countryCode} ${firstDigit}${maskedMiddle} ${lastTwoDigits}`
  }

  const generatePhoneHash = async (phoneE164: string): Promise<string | null> => {
    try {
      setIsGeneratingHash(true)
      const hash = await generatePhoneHashMutation.mutateAsync(phoneE164)
      return hash
    } catch (error) {
      console.error('Error generating phone hash:', error)
      return null
    } finally {
      setIsGeneratingHash(false)
    }
  }

  const normalizePhoneToE164 = (phone: string): string => {
    // Basic E.164 normalization
    let normalized = phone.replace(/\s+/g, '').replace(/[^\d+]/g, '')

    // If it doesn't start with +, assume Colombia (+57)
    if (!normalized.startsWith('+')) {
      if (normalized.startsWith('57')) {
        normalized = '+' + normalized
      } else if (normalized.startsWith('3') && normalized.length === 10) {
        normalized = '+57' + normalized
      } else {
        normalized = '+57' + normalized
      }
    }

    return normalized
  }

  const validateE164 = (phone: string): boolean => {
    const e164Regex = /^\+[1-9]\d{1,14}$/
    return e164Regex.test(phone)
  }

  return {
    maskPhoneNumber,
    generatePhoneHash,
    normalizePhoneToE164,
    validateE164,
    isGeneratingHash
  }
}