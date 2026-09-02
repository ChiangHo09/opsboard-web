import { GoNullString } from '../models/common';

const GO_ZERO_DATE = '0001-01-01';

const parseDate = (input: string | GoNullString | null | undefined): Date | null => {
  if (typeof input === 'object' && input !== null) {
    if (!input.Valid || !input.String) {
      return null;
    }
    input = input.String;
  }

  if (!input || typeof input !== 'string') {
    return null;
  }

  if (input.startsWith(GO_ZERO_DATE)) {
    return null;
  }

  const date = new Date(input);
  if (isNaN(date.getTime())) {
    return null;
  }
  return date;
};

export const formatDateTime = (
  dateTimeInput: string | GoNullString | null | undefined,
  placeholder = '-'
): string => {
  const date = parseDate(dateTimeInput);
  if (!date) return placeholder;

  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const seconds = date.getSeconds().toString().padStart(2, '0');

  return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
};

export const formatDate = (
  dateInput: string | GoNullString | null | undefined,
  placeholder = '-'
): string => {
  const date = parseDate(dateInput);
  if (!date) return placeholder;

  const year = date.getFullYear();
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');

  return `${year}/${month}/${day}`;
};
