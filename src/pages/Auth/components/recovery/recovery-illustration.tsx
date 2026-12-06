import checkIcon from "@/assets/auth/check-success.svg";
import mailIcon from "@/assets/auth/mail-illustration.svg";
import { cn } from "@/lib/utils";

// Figma 14 / 16: 84×76 tile, radius 20, 38px icon. Pink tile for mail, green for success.
const VARIANTS = {
  mail: { icon: mailIcon, tile: "bg-ky-primary-subtle" },
  success: { icon: checkIcon, tile: "bg-ky-success-bg" },
} as const;

export const RecoveryIllustration = ({ variant }: { variant: keyof typeof VARIANTS }) => {
  const { icon, tile } = VARIANTS[variant];
  return (
    <div className={cn("mx-auto flex h-[76px] w-[84px] items-center justify-center rounded-[20px]", tile)} aria-hidden>
      <img src={icon} alt="" width={38} height={38} className="size-[38px]" />
    </div>
  );
};
