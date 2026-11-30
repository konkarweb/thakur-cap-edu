export const lmsFeatures = [
  { bit: 1, label: 'Chapter and topic study material' },
  { bit: 2, label: 'Assignments' },
  { bit: 4, label: 'Live lectures and recordings' },
  { bit: 8, label: 'Ebook library' },
]

export const LMS_ALL = 15
export const hasLmsFeature = (mask, bit) => Boolean(Number(mask ?? LMS_ALL) & bit)
