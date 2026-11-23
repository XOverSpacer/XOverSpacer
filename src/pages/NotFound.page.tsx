import { Button, Group, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { Turtle } from "lucide-react";
import { useEffect } from "react";
import { Link } from "wouter";

export function NotFoundPage() {
  useEffect(() => {
    document.title = "404 - Page Not Found | X-OverSpacer";
  }, []);

  return (
    <SimpleGrid
      cols={{ base: 1, md: 2 }}
      spacing={150}
      verticalSpacing={30}
      mx="auto"
      mt={60}
      px="md"
    >
      {/* Left side: Error message and button home */}
      <Stack justify="center" gap="md">
        <Title order={1} size={72} fw={900}>
          404
        </Title>
        <Title order={1} size={42} fw={600}>
          Oops!
        </Title>
        <Text size="lg">The page you are looking for could not be found.</Text>
        <Group mt="md">
          <Button component={Link} href="/" size="md" radius="sm" px="xl">
            Return to homepage
          </Button>
        </Group>
      </Stack>

      {/* Right side: Turtle icon */}
      <Group justify="center" align="center" style={{ minHeight: 280 }}>
        <Turtle size={250} strokeWidth={1.2} className="text-primary-600" />
      </Group>
    </SimpleGrid>
  );
}
