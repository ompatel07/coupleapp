import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format, differenceInDays } from "date-fns"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function calculateMoodStreak(history: any[]): number {
  if (!history?.length) return 0

  const sorted = [...history].sort((a, b) => {
    const dateA = new Date(a.loggedAt || a.date || 0).getTime()
    const dateB = new Date(b.loggedAt || b.date || 0).getTime()
    return dateB - dateA
  })

  let streak = 0
  let current = new Date()
  current.setHours(0, 0, 0, 0)

  for (const entry of sorted) {
    const entryDate = new Date(entry.loggedAt || entry.date || 0)
    entryDate.setHours(0, 0, 0, 0)
    const diff = differenceInDays(current, entryDate)
    if (diff === 0) {
      if (streak === 0) streak++
      continue
    }
    if (diff === 1) {
      streak++
      current = entryDate
    } else {
      break
    }
  }

  return streak
}

export function formatRelationshipDate(dateStr: string): string {
  try {
    return `Since ${format(new Date(dateStr), 'MMMM yyyy')}`
  } catch (e) {
    return dateStr
  }
}

export const moodToText = (n: number): string => {
  const map: Record<number, string> = {
    1: 'stressed',
    2: 'sad',
    3: 'okay',
    4: 'happy',
    5: 'happy',
  }
  return map[n] ?? 'okay'
}

export const textToMood = (s: string): number => {
  const map: Record<string, number> = {
    stressed: 1,
    sad: 2,
    okay: 3,
    happy: 4,
  }
  return map[s] ?? 3
}
