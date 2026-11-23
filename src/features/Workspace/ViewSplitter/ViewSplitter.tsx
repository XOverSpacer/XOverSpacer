import { Splitter } from "@mantine/core";
import type { ReactNode } from "react";

interface ViewSplitterProps {
  threeDCol: ReactNode;
  twoDCol: ReactNode;
  fullScreen: boolean;
}

export function ViewSplitter({ threeDCol, twoDCol, fullScreen }: ViewSplitterProps) {
  return (
    <Splitter
      className="min-h-0 min-w-0 flex-1 select-none"
      onDragStartCapture={(event) => event.preventDefault()}
      classNames={{ handle: "bg-gray-300 " + (fullScreen ? "hidden" : "") }}
    >
      <Splitter.Pane
        defaultSize="67%"
        min="475px"
        className="mr-2 flex min-h-0 min-w-[475px] overflow-visible"
      >
        {threeDCol}
      </Splitter.Pane>
      <Splitter.Pane
        defaultSize="33%"
        min="430px"
        className={
          "ml-2 flex min-h-0 min-w-[430px] overflow-hidden " + (fullScreen ? "hidden" : "flex")
        }
      >
        {!fullScreen && twoDCol}
      </Splitter.Pane>
    </Splitter>
  );
}
