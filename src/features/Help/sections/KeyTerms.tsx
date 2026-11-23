import { Accordion, Text } from "@mantine/core";
import type { ReactNode } from "react";

// term + definition
function Term({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <Text component="dt" fw={700} className="border-r border-b border-gray-300 py-2 pr-6">
        {term}
      </Text>
      <Text component="dd" className="m-0 border-b border-gray-300 py-2 pl-6">
        {children}
      </Text>
    </>
  );
}

function TermList({ children }: { children: ReactNode }) {
  return (
    <dl className="m-0 grid grid-cols-[minmax(max-content,12rem)_1fr] border-t border-gray-300">
      {children}
    </dl>
  );
}

// only app specific terms start open
const OPEN_BY_DEFAULT = ["app"];

export function KeyTerms() {
  return (
    <Accordion multiple defaultValue={OPEN_BY_DEFAULT} variant="separated" radius="md">
      <Accordion.Item value="general">
        <Accordion.Control>
          <Text fw={600}>General terms</Text>
        </Accordion.Control>
        <Accordion.Panel>
          <TermList>
            <Term term="Lattice">
              Helices can either be packed in a <b>square</b> or <b>honeycomb</b> pattern. This is
              defined in the caDNAno design and is determined when importing.
            </Term>
            <Term term="Helix">
              A helix is a fixed position in the lattice that strands of DNA run along. Helices in
              the design preserve the numbering they had in caDNAno. They are visualised as
              cylinders in the 3D view and numbered circles in the 2D view.
            </Term>
            <Term term="Scaffold">
              The long strand that the whole structure folds around. Scaffolds typically have at
              most 7000-9000 nucleotides.
            </Term>
            <Term term="Staple">A short strand that holds the scaffold in shape.</Term>
          </TermList>
        </Accordion.Panel>
      </Accordion.Item>

      <Accordion.Item value="app">
        <Accordion.Control>
          <Text fw={600}>Application-specific terms</Text>
        </Accordion.Control>
        <Accordion.Panel>
          <TermList>
            <Term term="Crossover (X-over)">
              The point where a strand leaves one helix and continues on a neighbouring helix.
            </Term>
            <Term term="Spacer">
              Extra unpaired bases inserted inside a crossover between the helices. Spacers push the
              two helices apart and make the structure more flexible, which allows you to fine-tune
              its shape.
            </Term>
            <Term term="Slice">
              The plane between two neighbouring base positions, named by those positions, for
              example <b>Slice 15|16</b> sits between base positions 15 and 16. Every crossover you
              can edit sits in a slice.
            </Term>
            <Term term="Orientation">
              The direction a crossover runs across the lattice. Square designs have{" "}
              <b>horizontal</b> and <b>vertical</b>, while honeycomb designs have <b>vertical</b>,{" "}
              <b>up (60°)</b> and <b>down (60°)</b>.
            </Term>
          </TermList>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}
