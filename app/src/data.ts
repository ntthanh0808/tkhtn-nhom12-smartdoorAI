import { Door, FaceProfile } from "./type";

export const doors: Door[] = [
  { id: "lobby", name: "Cửa chính", location: "Tầng trệt" },
  { id: "lab", name: "Phòng thí nghiệm", location: "Tầng 5" },
  { id: "server", name: "Trung tâm dữ liệu", location: "Tầng hầm" },
];

export const initialFaces: FaceProfile[] = [
  {
    id: "face-hoa",
    name: "Vy",
    role: "Quản trị viên",
    note: "Quyền mở tất cả các cửa",
    createdAt: new Date().toISOString(),
  },
  {
    id: "face-minh",
    name: "Nguyễn Minh Anh",
    role: "Nhân viên",
    note: "Bộ phận kỹ thuật",
    createdAt: new Date().toISOString(),
  },
];

export const API_HOST = "http://192.168.0.100:8000";
