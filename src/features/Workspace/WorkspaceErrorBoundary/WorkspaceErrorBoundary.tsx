import { Paper, Text } from "@mantine/core";
import { TriangleAlert } from "lucide-react";
import type { ErrorInfo, ReactNode } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Link } from "wouter";

import { CentreColumn } from "@/components/CentreColumn/CentreColumn";
import { SubSectionTitleRow } from "@/components/SubSectionTitleRow/SubSectionTitleRow";

function WorkspaceErrorFallback() {
  return (
    <CentreColumn>
      <Paper radius="lg" p="sm" bg="red.0" bd="1px solid red.4" maw={480} mx="auto" role="alert">
        <SubSectionTitleRow title="Oops, an error occurred" icon={TriangleAlert} iconBg="red.1" />
        <Text c="dimmed" mb="xs" ml="sm">
          Please reload the page, or return to the{" "}
          <Link href="/" className="text-red-700">
            Home Page
          </Link>{" "}
          to open a different project.
        </Text>
      </Paper>
    </CentreColumn>
  );
}

function logError(error: unknown, info: ErrorInfo) {
  console.error("workspace crashed while rendering:", error, info.componentStack);
}

export function WorkspaceErrorBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary FallbackComponent={WorkspaceErrorFallback} onError={logError}>
      {children}
    </ErrorBoundary>
  );
}
