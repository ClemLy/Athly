import { useEffect, useState } from 'react';
import {
  getUpdateState, subscribeUpdate, startUpdateWatch, checkForUpdate, applyUpdate, getRunningBuild,
} from '../services/appUpdate';
import { isWorkoutActive, subscribeWorkoutActive } from '../utils/workoutActivity';
import { getBannerState } from '../utils/updateState';

export function useAppUpdate() {
  const [update, setUpdate] = useState(getUpdateState);
  const [workoutActive, setActive] = useState(isWorkoutActive);

  useEffect(() => {
    startUpdateWatch();
    setUpdate(getUpdateState());
    const offUpdate = subscribeUpdate(setUpdate);
    const offActive = subscribeWorkoutActive(setActive);
    return () => { offUpdate(); offActive(); };
  }, []);

  const banner = getBannerState({
    waiting: update.waiting,
    reloadNeeded: update.reloadNeeded,
    workoutActive,
    justUpdated: update.justUpdated,
  });

  return {
    banner,
    workoutActive,
    check: checkForUpdate,
    apply: () => { if (!isWorkoutActive()) applyUpdate(); },
    runningBuild: getRunningBuild(),
  };
}
