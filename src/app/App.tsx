import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { router } from "@/app/router";
import { useCloudDataStore } from "@/state/cloudData";
import { useSessionStore } from "@/state/session";
import { useApplyTheme } from "@/state/theme";
import { PwaToasts } from "@/ui/components/PwaToasts";

export function App() {
  useApplyTheme();
  const initialize = useSessionStore((state) => state.initialize);
  const cloudUser = useSessionStore((state) => state.cloudUser);
  const startCloudData = useCloudDataStore((state) => state.start);
  const stopCloudData = useCloudDataStore((state) => state.stop);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (cloudUser) {
      void startCloudData(cloudUser);
    } else {
      stopCloudData();
    }
  }, [cloudUser, startCloudData, stopCloudData]);

  return (
    <>
      <RouterProvider router={router} />
      <PwaToasts />
    </>
  );
}
