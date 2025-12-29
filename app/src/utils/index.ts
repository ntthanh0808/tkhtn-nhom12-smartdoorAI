export const toTimeLabel = (ioString: string): string => {
  const date = new Date(ioString);
  const day = date.getDate().toString().padStart(2, "0");
  const month = (date.getMonth() + 1).toString().padStart(2, "0");
  const hours = date.getHours().toString().padStart(2, "0");
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const seconds = date.getSeconds().toString().padStart(2, "0");

  return `${hours}:${minutes}:${seconds} ${day}/${month}`;
};

export const createId = (prefix: string): string => {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timeStamp = Date.now().toString(36);
  return `${prefix}-${timeStamp}-${randomPart}`;
};

export const getInitials = (name: string): string => {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(-2)
    .map((chunk) => chunk[0])
    .join("")
    .toUpperCase();
};
