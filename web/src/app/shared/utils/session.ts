const LAST_ACTIVITY_KEY = 'lastActivityTime';

export const updateLastActivityTime = (): void => {
  sessionStorage.setItem(LAST_ACTIVITY_KEY, Date.now().toString());
};

export const getLastActivityTime = (): number => {
  const time = sessionStorage.getItem(LAST_ACTIVITY_KEY);
  return time ? parseInt(time, 10) : 0;
};

export const clearActivityTime = (): void => {
  sessionStorage.removeItem(LAST_ACTIVITY_KEY);
};
