import TimeAgo, { type Formatter, type Props, type Suffix, type Unit } from "react-timeago";

const noSecsFormatter: Formatter = (
  _value: number,
  unit: Unit,
  suffix: Suffix,
  _epochMilliseconds: number,
  _nextFormatter: any,
  _now: () => number,
) => {
  if (unit === "second" && suffix === "ago") {
    return "just now";
  }
  return undefined; // use default formatter
};

export const TimeAgoWrapped = (props: Props) => {
  return <TimeAgo formatter={noSecsFormatter} {...props} />;
};
