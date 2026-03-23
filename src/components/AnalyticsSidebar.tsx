'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Car, CreditCard, LayoutDashboard } from 'lucide-react'

type Metrics = {
  totalSlots: number
  occupiedSlots: number
  todayRevenue: number
}

export default function AnalyticsSidebar() {
  const supabase = createClient()
  const [metrics, setMetrics] = useState<Metrics>({
    totalSlots: 0,
    occupiedSlots: 0,
    todayRevenue: 0,
  })

  useEffect(() => {
    async function fetchMetrics() {
      // Fetch Slots
      const { data: slots } = await supabase.from('Parking_Slots').select('id, is_occupied')
      
      const total = slots?.length || 0
      const occupied = slots?.filter(s => s.is_occupied).length || 0

      // Fetch today's records for revenue
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      
      const { data: records } = await supabase
        .from('Parking_Records')
        .select('fee')
        // Using gt for today's records (assuming entry_time or exit_time)
        .gte('exit_time', today.toISOString())
      
      const revenue = records?.reduce((acc, curr) => acc + (curr.fee || 0), 0) || 0

      setMetrics({
        totalSlots: total,
        occupiedSlots: occupied,
        todayRevenue: revenue
      })
    }

    fetchMetrics()

    // Subscribe to slot changes
    const slotsChannel = supabase
      .channel('public:Parking_Slots')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Parking_Slots' }, () => {
        fetchMetrics()
      })
      .subscribe()

    // Subscribe to record changes
    const recordsChannel = supabase
      .channel('public:Parking_Records')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Parking_Records' }, () => {
        fetchMetrics()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(slotsChannel)
      supabase.removeChannel(recordsChannel)
    }
  }, [])

  return (
    <aside className="w-64 border-r border-slate-800 bg-slate-950/50 backdrop-blur-xl flex flex-col p-4 shadow-2xl relative z-10">
      <div className="flex items-center gap-2 mb-8 px-2 text-emerald-500">
        <LayoutDashboard className="h-6 w-6" />
        <h1 className="font-bold text-xl tracking-tight text-slate-100">ParkSpace</h1>
      </div>

      <div className="space-y-4">
        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Total Slots</CardTitle>
            <Car className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-100">{metrics.totalSlots}</div>
            <p className="text-xs text-slate-500 mt-1">
              {metrics.totalSlots - metrics.occupiedSlots} available
            </p>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Occupied</CardTitle>
            <Car className="h-4 w-4 text-red-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-100">{metrics.occupiedSlots}</div>
            <p className="text-xs text-slate-500 mt-1">
              Currently in use
            </p>
          </CardContent>
        </Card>

        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-400">Today's Revenue</CardTitle>
            <CreditCard className="h-4 w-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-400">${metrics.todayRevenue.toFixed(2)}</div>
            <p className="text-xs text-slate-500 mt-1">
              Total collected today
            </p>
          </CardContent>
        </Card>
      </div>
    </aside>
  )
}
