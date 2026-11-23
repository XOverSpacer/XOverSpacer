import type { ReactNode } from "react";

interface CentreColumnProps {
  children: ReactNode;
}

export const CentreColumn = ({ children }: CentreColumnProps) => {
  return (
    <div className="flex justify-center">
      <div className="mt-1.5 w-full max-w-[max(75%,_1400px)]">{children}</div>
    </div>
  );
};
