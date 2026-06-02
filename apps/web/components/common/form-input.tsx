import { Input } from "@/components/ui/input";

interface FormInputProps {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  defaultValue?: string | number;
}

export function FormInput({
  label,
  name,
  type = "text",
  placeholder,
  defaultValue,
}: FormInputProps) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-neutral-700">
      {label}
      <Input
        defaultValue={defaultValue}
        name={name}
        placeholder={placeholder}
        type={type}
      />
    </label>
  );
}
