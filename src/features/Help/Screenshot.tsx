import { Box, Text } from "@mantine/core";
import type { ReactNode } from "react";

export function Screenshot({
  src,
  caption,
  maw,
}: {
  src: string;
  caption?: ReactNode;
  maw?: number | string;
}) {
  return (
    <Box component="figure" m={0} maw={maw}>
      <Box bg="gray.1" p="sm" className="rounded-lg">
        <img
          src={src}
          loading="lazy"
          className="block h-auto w-full rounded-md border border-gray-300"
        />
      </Box>

      {caption && (
        <Text component="figcaption" size="sm" c="dimmed" mt={4} ta="center">
          {caption}
        </Text>
      )}
    </Box>
  );
}
