import React, { useState } from 'react';
import { ArrowRight, MapPin, Plus, Ruler, Search, User } from 'lucide-react';
import { categoryLabel } from '../../../shared/propertyRules.js';
import { inrShort } from '../../lib/format';
import { Badge, Button, EmptyState, PageHeader } from '../ui';

export default function Properties({ lands, navigate, user }) {
  const [q, setQ] = useState('');
  const isBuyer = user.role === 'buyer';
  const add = () => navigate('/app/verifications?new');
  const list = lands.filter((l) => [l.survey_number, l.location, l.current_owner].join(' ').toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader
        title="Properties"
        description={isBuyer ? 'Properties you have added. Details are as you entered them, and are not proof of ownership.' : 'Properties added by buyers. Details are as entered and need checking.'}
        actions={isBuyer && <Button icon={Plus} onClick={add}>Add a property</Button>}
      />
      {lands.length === 0 ? (
        <EmptyState icon={MapPin} title="No properties yet" action={isBuyer && <Button icon={Plus} onClick={add}>Add a property</Button>}>Add the property you want to buy, and we’ll list the papers it needs.</EmptyState>
      ) : (
        <>
          <div className="relative mb-6 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-10" placeholder="Search number, place or owner" aria-label="Search properties" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((l) => (
              <div key={l.id} className="card flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-semibold break-all">{l.survey_number}</h2>
                    <p className="text-sm text-muted">{categoryLabel(l.category)}</p>
                  </div>
                  {l.sample && <Badge>Sample</Badge>}
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  {[[MapPin, 'Place', l.location], [Ruler, 'Size', l.area], [User, 'Owner', l.current_owner]].map(([Icon, k, v]) => (
                    <div key={k} className="flex items-start gap-2"><dt><Icon className="mt-0.5 h-4 w-4 text-muted" aria-label={k} /></dt><dd>{v}</dd></div>
                  ))}
                </dl>
                {l.guidance_value_inr > 0 && <p className="mt-3 text-sm text-muted">Guidance value {inrShort(l.guidance_value_inr)}</p>}
                {isBuyer && <div className="mt-auto pt-5"><Button size="sm" variant="secondary" iconRight={ArrowRight} onClick={() => navigate(`/app/verifications?new&land=${encodeURIComponent(l.id)}`)}>Verify this property</Button></div>}
              </div>
            ))}
          </div>
          {list.length === 0 && <p className="py-12 text-center text-sm text-muted">No property matches “{q}”.</p>}
        </>
      )}
    </>
  );
}
