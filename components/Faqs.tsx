/** @jsxImportSource theme-ui */
import { Trans } from "@/i18n";

export function PTsFaq(): JSX.Element {
  return (
    <dl sx={{ variant: "definitionList.default" }}>
      <dt>
        <Trans>How does Sense work?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.how-sense" />
        </p>
      </dd>

      <dt>
        <Trans>Where is my fixed APY coming from?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.pts.fixed-apy" />
        </p>
      </dd>

      <dt>
        <Trans>Where do PTs trade?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.pts.trade" />
        </p>
      </dd>

      <dt>
        <Trans>Why is buying PTs equivalent to shorting the market fixed rate?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.pts.shorting" />
        </p>
      </dd>

      <dt>
        <Trans>How is yield accrued if I sell PTs before maturity?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.pts.yield" />
        </p>
      </dd>
      <dt>
        <Trans>What is backing my PTs?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.pts.backing.0" />
        </p>
        <p>
          <Trans id="faqs.pts.backing.1" />
        </p>
      </dd>
      <dt>
        <Trans>What are the risks to PT holders?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.pts.risks.0" />
        </p>
        <p>
          <Trans id="faqs.pts.risks.1" />
        </p>
        <p>
          <Trans id="faqs.pts.risks.2" />
        </p>
        <p>
          <Trans id="faqs.risks.audit" />
        </p>
      </dd>
    </dl>
  );
}

export function YTsFaq(): JSX.Element {
  return (
    <dl sx={{ variant: "definitionList.default" }}>
      <dt>
        <Trans>How does Sense work?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.how-sense" />
        </p>
      </dd>
      <dt>
        <Trans>Why do my YTs cost a fixed APY?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.yts.fixed-apy.0" />
        </p>
        <p>
          <Trans id="faqs.yts.fixed-apy.1" />
        </p>
      </dd>

      <dt>
        <Trans>Where do YTs trade?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.yts.trade" />
        </p>
      </dd>
      <dt>
        <Trans>What is backing my YTs?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.yts.backing" />
        </p>
      </dd>

      <dt>
        <Trans>What are the risks to YTs holders?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.yts.risks.0" />
        </p>
        <p>
          <Trans id="faqs.yts.risks.1" />
        </p>
        <p>
          <Trans id="faqs.yts.risks.2" />
        </p>
        <p>
          <Trans id="faqs.yts.risks.audit" />
        </p>
      </dd>
    </dl>
  );
}

export function LPsFaq(): JSX.Element {
  return (
    <dl sx={{ variant: "definitionList.default" }}>
      <dt>
        <Trans>How does Sense work?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.how-sense" />
        </p>
        <p>
          <Trans id="faqs.lps.how-sense" />
        </p>
      </dd>
      <dt>
        <Trans>Where is the Space LP variable yield coming from?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.lps.yield" />
        </p>
      </dd>

      <dt>
        <Trans>What is backing my LPs?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.lps.backing" />
        </p>
      </dd>
      <dt>
        <Trans>What are the risks to LPs?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.lps.risks.0" />
        </p>
        <p>
          <Trans id="faqs.lps.risks.1" />
        </p>
        <p>
          <Trans id="faqs.lps.risks.2" />
        </p>
        <p>
          <Trans id="faqs.lps.risks.3" />
        </p>
        <p>
          <Trans id="faqs.risks.audit" />
        </p>
      </dd>
    </dl>
  );
}

export function MintFaq(): JSX.Element {
  return (
    <dl sx={{ variant: "definitionList.default" }}>
      <dt>
        <Trans>How does Sense work?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.how-sense" />
        </p>
      </dd>
      <dt>
        <Trans>Can I reverse my mint if I made it by mistake?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.mint.revert" />
        </p>
      </dd>

      <dt>
        <Trans>What is backing my PTs?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.pts.backing.0" />
        </p>
        <p>
          <Trans id="faqs.pts.backing.1" />
        </p>
      </dd>
      <dt>
        <Trans>What is backing my YTs?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.yts.backing" />
        </p>
      </dd>
      <dt>
        <Trans>What are the risks to PT & YT holders?</Trans>
      </dt>
      <dd>
        <p>
          <Trans id="faqs.mint.risks.0" />
        </p>
        <p>
          <Trans id="faqs.mint.risks.1" />
        </p>
        <p>
          <Trans id="faqs.mint.risks.2" />
        </p>
        <p>
          <Trans id="faqs.risks.audit" />
        </p>
      </dd>
    </dl>
  );
}
