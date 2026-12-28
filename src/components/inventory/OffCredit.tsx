import { cn } from "@/lib/utils";

const link = "underline underline-offset-2";

interface OffCreditProps {
  /** Links to the product's own page when it is known to exist there. */
  barcode?: string | null;
  className?: string;
}

/** Credit and licences that Open Food Facts asks for wherever its data or photos are shown. */
export function OffCredit({ barcode, className }: OffCreditProps) {
  const href = `https://world.openfoodfacts.org${barcode ? `/product/${barcode}` : ""}`;
  return (
    <p className={cn("text-center text-xs text-muted-foreground", className)}>
      Product data:{" "}
      <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
        Open Food Facts
      </a>{" "}
      (
      <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer" className={link}>
        ODbL
      </a>
      ), photos{" "}
      <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener noreferrer" className={link}>
        CC BY-SA
      </a>
    </p>
  );
}
