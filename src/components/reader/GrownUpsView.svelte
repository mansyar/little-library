<script lang="ts">
  import type { GrownUpsContent } from '../../lib/grown-ups/index.ts';
  import { hrefForLibrary } from '../../lib/reader/index.ts';
  import { UI_STRINGS } from '../../lib/ui-strings.ts';

  interface GrownUpsViewProps {
    readonly content: GrownUpsContent;
  }

  let { content }: GrownUpsViewProps = $props();

  const grownUps = UI_STRINGS.grownUps;

  function publicDomainLabel(value: boolean | null): string {
    if (value === true) {
      return grownUps.publicDomainTrue;
    }
    if (value === false) {
      return grownUps.publicDomainFalse;
    }
    return grownUps.publicDomainUnknown;
  }
</script>

<section class="grown-ups-view" aria-label={grownUps.regionLabel}>
  <div class="grown-ups-shell">
    <header class="grown-ups-header">
      <p class="reader-wordmark grown-ups-wordmark">{UI_STRINGS.wordmark}</p>
      <h1 class="grown-ups-title">{grownUps.heading}</h1>
      <p class="grown-ups-introduction">{grownUps.introduction}</p>
      <p class="grown-ups-back-row">
        <a
          class="reader-action reader-action--quiet grown-ups-back-link"
          href={hrefForLibrary()}
          tabindex="0"
        >
          {grownUps.backToLibrary}
        </a>
      </p>
    </header>

    <section class="reader-panel grown-ups-section" aria-labelledby="grown-ups-install-heading">
      <h2 id="grown-ups-install-heading" class="grown-ups-heading">
        {grownUps.installHeading}
      </h2>
      <p class="grown-ups-body">{grownUps.installIntro}</p>
      <ul class="grown-ups-statements grown-ups-install-steps">
        {#each grownUps.installSteps as step (step)}
          <li>{step}</li>
        {/each}
      </ul>
    </section>

    <section
      class="reader-panel grown-ups-section"
      aria-labelledby="grown-ups-story-credits-heading"
    >
      <h2 id="grown-ups-story-credits-heading" class="grown-ups-heading">
        {content.storyCredits.heading}
      </h2>
      {#if content.storyCredits.credits.length === 0}
        <p class="grown-ups-body">{content.storyCredits.emptyMessage}</p>
      {:else}
        <ul class="grown-ups-list">
          {#each content.storyCredits.credits as credit (credit.id)}
            <li class="grown-ups-item">
              <h3 class="grown-ups-item-title">{credit.title}</h3>
              {#if credit.subtitle !== undefined && credit.subtitle.length > 0}
                <p class="grown-ups-subtitle">{credit.subtitle}</p>
              {/if}
              <dl class="grown-ups-definitions">
                <div class="grown-ups-definition">
                  <dt>{grownUps.creditLabel}</dt>
                  <dd>{credit.credit}</dd>
                </div>
                {#if credit.sourceFable !== undefined && credit.sourceFable.length > 0}
                  <div class="grown-ups-definition">
                    <dt>{grownUps.sourceFableLabel}</dt>
                    <dd>{credit.sourceFable}</dd>
                  </div>
                {/if}
                {#if credit.sourceAttribution !== undefined && credit.sourceAttribution.length > 0}
                  <div class="grown-ups-definition">
                    <dt>{grownUps.sourceAttributionLabel}</dt>
                    <dd>{credit.sourceAttribution}</dd>
                  </div>
                {/if}
                {#if credit.sourceNotes !== undefined && credit.sourceNotes.length > 0}
                  <div class="grown-ups-definition">
                    <dt>{grownUps.sourceNotesLabel}</dt>
                    <dd>{credit.sourceNotes}</dd>
                  </div>
                {/if}
                <div class="grown-ups-definition">
                  <dt>{grownUps.publicDomainLabel}</dt>
                  <dd>{publicDomainLabel(credit.publicDomain)}</dd>
                </div>
              </dl>
            </li>
          {/each}
        </ul>
      {/if}
    </section>

    <section class="reader-panel grown-ups-section" aria-labelledby="grown-ups-narration-heading">
      <h2 id="grown-ups-narration-heading" class="grown-ups-heading">
        {content.narration.heading}
      </h2>
      <p class="grown-ups-body">{content.narration.summary}</p>
      <p class="grown-ups-body grown-ups-voice-status">{content.narration.voiceStatus}</p>
      <dl class="grown-ups-definitions">
        {#each content.narration.facts as fact (fact.label)}
          <div class="grown-ups-definition">
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        {/each}
      </dl>
    </section>

    <section class="reader-panel grown-ups-section" aria-labelledby="grown-ups-privacy-heading">
      <h2 id="grown-ups-privacy-heading" class="grown-ups-heading">{content.privacy.heading}</h2>
      <p class="grown-ups-body">{content.privacy.summary}</p>
      <ul class="grown-ups-statements">
        {#each content.privacy.statements as statement (statement)}
          <li>{statement}</li>
        {/each}
      </ul>
      <p class="grown-ups-body">{content.privacy.storageIntro}</p>
      <dl class="grown-ups-definitions">
        {#each content.privacy.storageEntries as entry (entry.storageKey)}
          <div class="grown-ups-definition">
            <dt class="grown-ups-storage-key">{entry.storageKey}</dt>
            <dd>{entry.purpose}</dd>
          </div>
        {/each}
      </dl>
      <p class="grown-ups-body">{content.privacy.clearingNote}</p>
    </section>

    <section class="reader-panel grown-ups-section" aria-labelledby="grown-ups-licences-heading">
      <h2 id="grown-ups-licences-heading" class="grown-ups-heading">
        {grownUps.licenceLedgerHeading}
      </h2>
      {#each content.licenceLedger as category (category.id)}
        <section
          class="grown-ups-ledger-category"
          aria-labelledby={`grown-ups-ledger-${category.id}-heading`}
        >
          <h3 id={`grown-ups-ledger-${category.id}-heading`} class="grown-ups-subheading">
            {category.title}
          </h3>
          {#if category.summary !== undefined && category.summary.length > 0}
            <p class="grown-ups-body">{category.summary}</p>
          {/if}
          <ul class="grown-ups-list">
            {#each category.entries as entry (entry.id)}
              <li class="grown-ups-item">
                <h4 class="grown-ups-item-title">{entry.name}</h4>
                <dl class="grown-ups-definitions">
                  {#if entry.version !== undefined && entry.version.length > 0}
                    <div class="grown-ups-definition">
                      <dt>{grownUps.versionLabel}</dt>
                      <dd>{entry.version}</dd>
                    </div>
                  {/if}
                  <div class="grown-ups-definition">
                    <dt>{grownUps.scopeLabel}</dt>
                    <dd>{entry.scope}</dd>
                  </div>
                  <div class="grown-ups-definition">
                    <dt>{grownUps.licenceLabel}</dt>
                    <dd>{entry.licence}</dd>
                  </div>
                  <div class="grown-ups-definition">
                    <dt>{grownUps.provenanceLabel}</dt>
                    <dd>{entry.provenance}</dd>
                  </div>
                  <div class="grown-ups-definition">
                    <dt>{grownUps.distributionLabel}</dt>
                    <dd>{entry.distributionStatus}</dd>
                  </div>
                  {#if entry.notes !== undefined && entry.notes.length > 0}
                    <div class="grown-ups-definition">
                      <dt>{grownUps.notesLabel}</dt>
                      <dd>{entry.notes}</dd>
                    </div>
                  {/if}
                </dl>
              </li>
            {/each}
          </ul>
        </section>
      {/each}
    </section>
  </div>
</section>
