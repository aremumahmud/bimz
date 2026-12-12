import "@shopify/ui-extensions/preact";
import { render } from "preact";
import { label, returnUrl } from "./backToBimz.js";

export default async () => {
  render(<BackToBimz />, document.body);
};

function BackToBimz() {
  const href = returnUrl(shopify.attributes.value, shopify.settings.value);
  return (
    <s-button href={href} variant="secondary">
      {label(shopify.settings.value)}
    </s-button>
  );
}
