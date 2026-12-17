'use client';
import { useMemo } from 'react';
import { today } from './dates';
import { accounts, type Account } from './finance';
import { ratings } from './rating';
import { useRecords } from './store';

export function useAccounts(): Map<string, Account> {
  const [players, charges, money, day] = [useRecords('players').list, useRecords('charges').list, useRecords('money').list, today()];
  return useMemo(() => accounts(players, charges, money, day), [players, charges, money, day]);
}
export function useRatings() {
  const [players, games] = [useRecords('players').list, useRecords('games').list];
  return useMemo(() => ratings(players, games), [players, games]);
}
