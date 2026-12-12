import "@shopify/ui-extensions/preact";
import { render } from "preact";
import { label, returnUrl } from "./backToBimz.js";

export default async () => {
  render(<BackToBimz />, document.body);
};

function BackToBimz() {
  // Signals: re-render when attributes or settings change.
  const href = returnUrl(shopify.attributes.value, shopify.settings.value);
  return (
    <s-stack gap="small-200">
      <s-text>Your order is in. You can keep browsing on our site.</s-text>
      <s-button href={href} variant="primary" inlineSize="fill">
        {label(shopify.settings.value)}
      </s-button>
    </s-stack>
  );
}
