import type { operacjeKart } from './operacjeKart';

/** Typy pomocnicze ekranu „Karty”. */
export type OperacjeKart = ReturnType<typeof operacjeKart>;
export type WidokKart = 'podglad' | 'tabela';
export type StronaKart = 'przod' | 'tyl' | 'obie';
export type KierunekSortowania = 'rosnaco' | 'malejaco';
