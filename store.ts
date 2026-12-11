import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { teamsReducer } from './features/teams/state';
import { standingsReducer } from './features/standings/state';

export const store = configureStore({ reducer: { teams: teamsReducer, standings: standingsReducer } });
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector = useSelector.withTypes<ReturnType<typeof store.getState>>();
