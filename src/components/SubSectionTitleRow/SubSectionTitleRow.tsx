import { Flex, Title, Box } from "@mantine/core";
import type { LucideIcon } from "lucide-react";

interface SubSectionTitleRowProps {
  title: string;
  icon: LucideIcon;
  // background of the tinted box behind the icon
  iconBg?: string;
  titleOffsetY?: number;
}

export const SubSectionTitleRow = ({
  title,
  icon: Icon,
  iconBg,
  titleOffsetY,
}: SubSectionTitleRowProps) => {
  return (
    <Flex direction="row" gap="xs" m="sm" align="center">
      <Box
        bg={iconBg ?? "brand.1"}
        c={iconBg ? undefined : "brand.7"}
        className="flex shrink-0 rounded-md p-2"
      >
        <Icon size={24} />
      </Box>

      <Title order={2} pos={titleOffsetY === undefined ? undefined : "relative"} top={titleOffsetY}>
        {title}
      </Title>
    </Flex>
  );
};
