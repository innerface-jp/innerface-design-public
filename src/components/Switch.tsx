import * as RSwitch from "@radix-ui/react-switch";

export function Switch(props: RSwitch.SwitchProps) {
  return (
    <RSwitch.Root {...props} className="if-switch">
      <RSwitch.Thumb className="if-switch__thumb" />
    </RSwitch.Root>
  );
}
