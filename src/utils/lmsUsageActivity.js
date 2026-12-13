export const lmsPlaybackEvent = 'lms:playback-advanced'
export const lmsNavigationEvent = 'lms:page-viewed'
export const reportLmsPlayback = () => document.dispatchEvent(new Event(lmsPlaybackEvent))
export const reportLmsNavigation = () => document.dispatchEvent(new Event(lmsNavigationEvent))
