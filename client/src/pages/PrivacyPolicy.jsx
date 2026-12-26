export default function PrivacyPolicy({ settings = {} }) {

  return (
    <main className="site-container nm-privacy-page">

      <h1>Privacy Policy</h1>

      <section>
        <h2>1. Introduction</h2>

        <p>
          Nuurmart respects your privacy. This policy explains
          how information is collected, used and shared when
          you browse and interact with our online store.
        </p>
      </section>

      <section>
        <h2>2. Information We Process</h2>

        <p>
          When you allow marketing tracking, we may process
          browser information, IP address, browser identifiers,
          advertising click identifiers, visited pages,
          product interactions and shopping activity.
        </p>

        <p>
          Shopping and account information may also be
          processed when you use the corresponding store
          services or submit information to us.
        </p>
      </section>

      <section>
        <h2>3. Meta Pixel & Conversions API</h2>

        <p>
          We use Meta Pixel and Conversions API, with your
          marketing permission, to measure advertisement
          performance, understand website interactions and
          improve relevant advertising.
        </p>

        <p>
          Supported tracking events currently include
          PageView, ViewContent, Search, AddToCart,
          AddToWishlist, InitiateCheckout and Purchase.
          With marketing permission, we may share product
          identifiers, quantities, prices, currency and
          order value for advertising measurement.
          Customer names, phone numbers and delivery addresses
          are not included in our Purchase event payload.
        </p>

        <p>
          Browser and server events may share a unique event
          identifier to avoid duplicate conversion measurement.
        </p>
      </section>

      <section>
        <h2>4. Cookies & Browser Storage</h2>

        <p>
          With your marketing permission, Meta may use browser
          and advertising identifiers, including _fbp and _fbc,
          where available.
        </p>

        <p>
          Nuurmart stores your marketing preference in browser
          storage until you change or clear it. Our marketing
          consent cookie may remain valid for up to 180 days
          and is renewed during consenting visits.
        </p>

        <p>
          You may decline marketing tracking without losing
          access to normal shopping functions.
        </p>
      </section>

      <section>
        <h2>5. Third-Party Services</h2>

        <p>
          Nuurmart uses service providers including Hostinger and Vercel
          for hosting, MongoDB Atlas for database services,
          ImageKit for media management and Meta for
          permitted marketing measurement.
        </p>

        <p>
          Information may be processed outside your country,
          subject to applicable data protection requirements.
        </p>

        <p>
          For information about Meta's own data practices,
          please visit its{" "}
          <a
            href="https://www.facebook.com/privacy/policy/"
            target="_blank"
            rel="noreferrer"
          >
            Privacy Policy
          </a>.
        </p>
      </section>

      <section>
        <h2>6. Data Security</h2>

        <p>
          We use access controls, encryption and server-side
          security measures to protect administrative
          credentials and marketing integration secrets.
          No online system can guarantee absolute security.
        </p>
      </section>

      <section>
        <h2>7. Data Retention</h2>

        <p>
          Information should be retained only as necessary
          for the purposes for which it is processed and
          applicable legal obligations. Third-party providers
          may apply their own retention policies.
        </p>
      </section>

      <section>
        <h2>8. Your Privacy Choices</h2>

        <p>
          You can change or withdraw marketing permission
          using the Marketing Preferences controls on this
          page. Withdrawal applies to future tracking.
          You may also request access, correction or deletion
          of personal information, subject to applicable law.
        </p>

        <a href="#marketing-preferences">
          Manage Marketing Preferences
        </a>
      </section>

      <section>
        <h2>9. Policy Updates</h2>

        <p>
          We may update this policy when our services,
          tracking technologies or legal requirements change.
        </p>
      </section>

      <section>
        <h2>10. Contact Us</h2>

        <p>
          For privacy-related questions or requests,
          please contact Nuurmart.
        </p>

        {settings.email && (
          <p>
            Email:{" "}
            <a href={`mailto:${settings.email}`}>
              {settings.email}
            </a>
          </p>
        )}

        {settings.phone && (
          <p>Phone: {settings.phone}</p>
        )}

        {!settings.email && !settings.phone && (
          <p>
            Privacy contact details have not yet been configured.
          </p>
        )}
      </section>

    </main>
  );
}
