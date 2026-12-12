import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { z } from 'zod'
import { Input } from '@/components/ui/input'
import { FilterField } from '@/components/FilterField'
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch'
import {
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  MessageSquare,
  Heart,
} from 'lucide-react'
import { usePosts, useTogglePost, useDeletePost } from '@/hooks/usePosts'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import type { DebatePost, PostStatus } from '@/types/post'

// Filtros y paginación viven en la URL: si no, al navegar a otra pantalla (ej.
// editar un post) y volver con "atrás", se pierden la página y el filtro.
// .default() (no solo .catch()) es necesario para que TanStack Router sepa,
// a nivel de tipos, que estos campos son opcionales al navegar hacia esta
// ruta (ej. <Link to="/dashboard/debate"> sin pasar `search`); .catch() de
// más protege contra valores inválidos en la URL (ej. ?page=abc).
const debateSearchSchema = z.object({
  page: z.coerce.number().int().min(1).default(1).catch(1),
  status: z
    .enum(['all', 'published', 'scheduled', 'inactive'])
    .default('all')
    .catch('all'),
  search: z.string().max(100).default('').catch(''),
})

export const Route = createFileRoute('/dashboard/debate/')({
  validateSearch: debateSearchSchema,
  component: DebatePage,
})

const ITEMS_PER_PAGE = 20

function DebatePage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { page } = search
  const statusFilter: PostStatus = search.status

  const { data, isLoading, refetch, isFetching } = usePosts({
    page,
    limit: ITEMS_PER_PAGE,
    status: statusFilter,
    search: search.search || undefined,
  })

  const toggleMutation = useTogglePost()
  const deleteMutation = useDeletePost()
  const [deleteTarget, setDeleteTarget] = useState<DebatePost | null>(null)

  const posts = data?.data ?? []
  const pagination = data?.pagination

  const setPage = (next: number) => {
    navigate({ search: (prev) => ({ ...prev, page: next }) })
  }

  const [searchInput, setSearchInput] = useDebouncedSearch(search.search, (value) =>
    navigate({ search: (prev) => ({ ...prev, search: value, page: 1 }), replace: true }),
  )

  const handleStatusChange = (value: PostStatus) => {
    navigate({ search: (prev) => ({ ...prev, status: value, page: 1 }), replace: true })
  }

  const onToggle = (post: DebatePost) => {
    toggleMutation.mutate({ id: post.id, isActive: !post.isActive })
  }

  const onConfirmDelete = () => {
    if (!deleteTarget) return
    deleteMutation.mutate(deleteTarget.id, {
      onSuccess: () => setDeleteTarget(null),
    })
  }

  return (
    <div className="space-y-6">
      <div className="page-header flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Debate</h1>
          <p className="text-muted-foreground">
            Gestioná los posts de debate de la aplicación
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          </Button>
          <Button asChild>
            <Link to="/dashboard/debate/new">
              <Plus className="mr-2 h-4 w-4" />
              Crear post
            </Link>
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="filter-bar flex flex-wrap items-end gap-4">
        <FilterField label="Buscar" htmlFor="f-search" className="w-full sm:w-[260px]">
          <Input
              id="f-search"
            placeholder="Buscar en el texto del post"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </FilterField>
        <FilterField label="Estado" htmlFor="f-status">
          <Select value={statusFilter} onValueChange={(v) => handleStatusChange(v as PostStatus)}>
            <SelectTrigger id="f-status" className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los posts</SelectItem>
              <SelectItem value="published">Publicados</SelectItem>
              <SelectItem value="scheduled">Programados</SelectItem>
              <SelectItem value="inactive">Inactivos</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
      </div>

      {/* Tabla */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Post</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Publicación</TableHead>
              <TableHead className="text-right">Comentarios</TableHead>
              <TableHead className="text-right">Reacciones</TableHead>
              <TableHead className="text-center">Activo</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  Cargando...
                </TableCell>
              </TableRow>
            ) : posts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  No hay posts para mostrar
                </TableCell>
              </TableRow>
            ) : (
              posts.map((post) => (
                <TableRow key={post.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <img
                        src={post.images[0]?.url}
                        alt={post.description}
                        className="h-10 w-10 rounded object-cover"
                      />
                      <p className="max-w-md truncate text-sm font-medium">
                        {post.description}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge post={post} />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(post.publishedAt)}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    <Link
                      to="/dashboard/debate/comments"
                      search={{ postId: post.id }}
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      <MessageSquare className="h-3 w-3 text-muted-foreground" />
                      {formatNumber(post._count?.comments ?? 0)}
                    </Link>
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Heart className="h-3 w-3 text-muted-foreground" />
                      {formatNumber(post._count?.reactions ?? 0)}
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <Switch
                      checked={post.isActive}
                      onCheckedChange={() => onToggle(post)}
                      disabled={toggleMutation.isPending}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" asChild>
                      <Link to="/dashboard/debate/$postId" params={{ postId: post.id }}>
                        <Pencil className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(post)}
                      aria-label="Eliminar post"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Paginación */}
      {pagination && pagination.totalPages > 1 && (
        <div className="page-header flex items-start justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Mostrando {(pagination.page - 1) * pagination.limit + 1} a{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} de{' '}
            {pagination.total} resultados
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </Button>
            <span className="text-sm text-muted-foreground">
              Página {pagination.page} de {pagination.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page + 1)}
              disabled={page >= pagination.totalPages}
            >
              Siguiente
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar este post?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. El post, sus imágenes y comentarios asociados se
              eliminarán permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={onConfirmDelete}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? 'Eliminando...' : 'Eliminar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function StatusBadge({ post }: { post: DebatePost }) {
  const now = useMemo(() => new Date(), [])
  if (!post.isActive) {
    return <Badge variant="secondary">Inactivo</Badge>
  }
  if (new Date(post.publishedAt).getTime() > now.getTime()) {
    return <Badge variant="outline">Programado</Badge>
  }
  return <Badge>Publicado</Badge>
}

function formatDate(date: string) {
  return new Date(date).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatNumber(num: number) {
  return new Intl.NumberFormat('es-AR').format(num)
}
