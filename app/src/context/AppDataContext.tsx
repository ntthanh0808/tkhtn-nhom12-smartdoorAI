import {
  createContext,
  Dispatch,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { AccessLogEntry, Door, FaceProfile } from "../type";
import { API_HOST, doors, initialFaces } from "../data";
import { createId } from "../utils";

export type AppDataContextValue = {
  faces: FaceProfile[];
  setFaces: React.Dispatch<React.SetStateAction<FaceProfile[]>>;
  refreshFaces: () => Promise<boolean>;
  accessLog: AccessLogEntry[];
  addAccessLogEntry: (entry: AccessLogEntry) => void;
  doors: Door[];
  mainDoor: Door;
  apiHost: string;
};

const AppDataContext = createContext<AppDataContextValue | undefined>(
  undefined
);

export const useAppData = (): AppDataContextValue => {
  const context = useContext(AppDataContext);
  if (!context) {
    throw new Error("useAppData must be used within AppDataProvider");
  }
  return context;
};

type AppDataProviderProps = {
  children: ReactNode;
};

export const AppDataProvider = ({ children }: AppDataProviderProps) => {
  const [faces, setFaces] = useState<FaceProfile[]>(initialFaces);
  const [accessLog, setAccessLog] = useState<AccessLogEntry[]>([]);

  const mainDoor = doors[0];

  const addAccessLogEntry = useCallback((entry: AccessLogEntry) => {
    setAccessLog((prev) => [entry, ...prev]);
  }, []);

  const fetchFaces = useCallback(async (): Promise<boolean> => {
    try {
      const faceUrl = `${API_HOST}/faces`;
      const response = await fetch(faceUrl, {
        method: "GET",
      });
      if (!response.ok) {
        console.error(`Faces API error: ${response.status}`);
        return false;
      }
      const data: string[][] = await response.json();
      const faceMap = new Map<string, FaceProfile>();
      if (Array.isArray(data)) {
        data.forEach((item) => {
          if (Array.isArray(item) && item.length >= 2) {
            const [id, name, role, note] = item;
            const trimmedName = typeof name === "string" ? name.trim() : "";
            const trimmedId = typeof id === "string" ? id.trim() : "";
            if (trimmedName) {
              const mapKey = trimmedId || trimmedName;
              if (!faceMap.has(mapKey)) {
                faceMap.set(mapKey, {
                  id: trimmedId || createId("face"),
                  name: trimmedName,
                  role:
                    (role && typeof role === "string" && role.trim()) ||
                    "Nhân viên",
                  note:
                    (note && typeof note === "string" && note.trim()) ||
                    undefined,
                  createdAt: new Date().toISOString(),
                });
              }
            }
          }
        });
      }
      const fetchedFaces = Array.from(faceMap.values());
      if (fetchedFaces.length > 0) {
        setFaces(fetchedFaces);
      }
      return true;
    } catch (error) {
      console.error("Lỗi khi tải danh sách khuôn mặt:", error);
      return false;
    }
  }, []);

  useEffect(() => {
    fetchFaces();
  }, []);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const historyUrl = `${API_HOST}/history`;
        const response = await fetch(historyUrl, {
          method: "GET",
        });
        if (!response.ok) {
          console.error(`History API error: ${response.status}`);
          return;
        }

        const data: string[][] = await response.json();
        const accessLogEntries: AccessLogEntry[] = [];
        if (Array.isArray(data)) {
          data.forEach((item) => {
            const [faceName, time] = item;
            if (
              faceName &&
              typeof faceName === "string" &&
              time &&
              typeof time === "string"
            ) {
              accessLogEntries.push({
                id: createId("log"),
                time: time.trim(),
                doorName: mainDoor.name,
                faceName: faceName.trim(),
                message: `Mở cửa cho ${faceName.trim()} tại ${mainDoor.name}`,
              });
            }
          });
        }
        if (accessLogEntries.length > 0) {
          setAccessLog(accessLogEntries);
        }
      } catch (error) {
        console.error("Lỗi khi tải nhật ký truy cập:", error);
      }
    };

    fetchHistory();
  }, [mainDoor.name]);

  const providerValue = useMemo(
    () => ({
      faces,
      setFaces,
      refreshFaces: fetchFaces,
      accessLog,
      addAccessLogEntry,
      doors,
      mainDoor,
      apiHost: API_HOST,
    }),
    [faces, accessLog, addAccessLogEntry, mainDoor, fetchFaces]
  );

  return (
    <AppDataContext.Provider value={providerValue}>
      {children}
    </AppDataContext.Provider>
  );
};
