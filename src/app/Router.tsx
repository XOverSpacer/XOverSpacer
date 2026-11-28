import { Activity, useCallback, useRef } from "react";
import { Route, Switch, useLocation, useRoute } from "wouter";

import { HelpPage } from "@/pages/Help.page";
import { HomePage } from "@/pages/Home.page";
import { NotFoundPage } from "@/pages/NotFound.page";
import { WorkspacePage } from "@/pages/Workspace.page";
import { useEphemeralStore } from "@/stores/ephemeralStore";

import { PAGE_SCROLL_ID } from "./pageScroll";

export function Router() {
  const [location] = useLocation();
  const [isHelp] = useRoute("/help");
  const [isWorkspace, params] = useRoute("/project/:projectId");
  const currentProjectId = useEphemeralStore(
    (state) => state.currentProject?.store.getState().projectId,
  );
  const projectId = isWorkspace ? params.projectId : currentProjectId;
  const helpScrollTop = useRef(0);
  const restoreHelpScroll = useCallback((element: HTMLDivElement | null) => {
    if (!element) {
      return undefined;
    }
    if (!window.location.hash) {
      element.scrollTop = helpScrollTop.current;
    }

    return () => {
      helpScrollTop.current = element.scrollTop;
    };
  }, []);

  return (
    <>
      {/* keep the WorkspacePage loaded when on other tabs to avoid remounts */}
      <Activity mode={isWorkspace ? "visible" : "hidden"}>
        <div className="flex min-h-0 flex-1 flex-col">
          <WorkspacePage projectId={projectId} />
        </div>
      </Activity>
      {!isWorkspace && (
        <div
          key={location}
          ref={isHelp ? restoreHelpScroll : undefined}
          id={PAGE_SCROLL_ID}
          className="min-h-0 flex-1 overflow-y-auto mask-[linear-gradient(to_bottom,transparent,black_1.25rem)]"
        >
          <Switch>
            <Route path="/" component={HomePage} />
            <Route path="/help" component={HelpPage} />
            <Route path="*" component={NotFoundPage} />
          </Switch>
        </div>
      )}
    </>
  );
}
