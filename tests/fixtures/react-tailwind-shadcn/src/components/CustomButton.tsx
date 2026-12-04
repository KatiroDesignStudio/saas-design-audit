type CustomButtonProps = {
  label: string;
  onClick?: () => void;
};

export function CustomButton({ label, onClick }: CustomButtonProps) {
  return (
    <button type="button" onClick={onClick} className="rounded-md bg-[#2563eb] px-4 py-2 text-white hover:bg-[#1d4ed8]">
      {label}
    </button>
  );
}
