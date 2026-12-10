import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AdForm } from '@/components/ads/AdForm'
import { useAd, useUpdateAd } from '@/hooks/useAds'
import type { CreateAdDto } from '@/types/ad'

export const Route = createFileRoute('/dashboard/campaigns/$adId')({
  component: EditAdPage,
})

function EditAdPage() {
  const { adId } = Route.useParams()
  const navigate = useNavigate()
  const { data, isLoading } = useAd(adId)
  const updateMutation = useUpdateAd()

  const onSubmit = async ({ file: _file, ...rest }: CreateAdDto) => {
    try {
      await updateMutation.mutateAsync({
        id: adId,
        // destinationUrl siempre se manda explícito (string o null): si se omite
        // en vez de null, el PATCH lo interpreta como "no tocar" y no se borra.
        data: { ...rest, destinationUrl: rest.destinationUrl ?? null },
      })
      navigate({ to: '/dashboard/campaigns' })
    } catch {
      // El error ya se muestra en un toast desde useUpdateAd
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">Cargando...</p>
      </div>
    )
  }

  if (!data?.data) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">Anuncio no encontrado</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Editar anuncio</h1>
        <p className="text-muted-foreground">
          Modificá los datos del anuncio
        </p>
      </div>

      <AdForm
        defaultValues={data.data}
        onSubmit={onSubmit}
        isLoading={updateMutation.isPending}
      />
    </div>
  )
}
